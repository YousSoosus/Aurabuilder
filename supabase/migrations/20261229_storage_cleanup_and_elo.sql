-- ============================================================================
-- Anime Fit-Battle: Auto-Cleanup (Verlauf & Hall of Fame) + Globales Elo-System
-- Einmalig im Supabase SQL Editor ausführen.
-- ============================================================================

-- 1) Globales Leaderboard (genau 1 Zeile pro persistenter Account-UUID)
create table if not exists public.leaderboard (
  player_id uuid primary key,
  display_name text not null check (char_length(trim(display_name)) between 2 and 20),
  icon text not null default '🔥' check (
    char_length(icon) between 1 and 8
    and icon !~* '(data:|https?:|<)'
  ),
  elo integer not null default 1000 check (elo between 100 and 5000),
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  updated_at timestamptz not null default now()
);

create index if not exists idx_leaderboard_elo
  on public.leaderboard (elo desc, wins desc, updated_at asc);

-- 2) Schutz gegen doppeltes Elo-Zählen (Idempotenz)
create table if not exists public.ranked_matches_processed (
  match_id text primary key check (char_length(match_id) between 4 and 64),
  winner_id uuid not null,
  processed_at timestamptz not null default now()
);

-- 3) Kompakter Match-Verlauf (ohne Base64-Bilder, FIFO max. 60 / 30 Tage)
create table if not exists public.match_history (
  match_id text primary key check (char_length(match_id) between 4 and 64),
  mode text not null check (mode in ('local', 'online')),
  filter text not null default 'all' check (filter in ('all', 'male', 'female')),
  player_count integer not null default 2 check (player_count between 2 and 4),
  players jsonb not null default '[]'::jsonb,
  winner_name text not null default '' check (char_length(winner_name) <= 24),
  ai_winner text not null default 'tie' check (char_length(ai_winner) <= 8),
  verdict_reason text not null default '' check (
    char_length(verdict_reason) <= 260
    and verdict_reason !~* '(data:image|base64,)'
  ),
  top_score numeric(3,1) not null default 0 check (top_score between 0 and 10),
  created_at timestamptz not null default now()
);

create index if not exists idx_match_history_created
  on public.match_history (created_at desc);

-- 4) Geschützte Hall of Fame (Top-50 höchste Scores, keine Bilder)
create table if not exists public.hall_of_fame (
  match_id text primary key check (char_length(match_id) between 4 and 64),
  winner_name text not null default '' check (char_length(winner_name) <= 24),
  top_score numeric(3,1) not null check (top_score between 0 and 10),
  mode text not null default 'local' check (mode in ('local', 'online')),
  filter text not null default 'all' check (filter in ('all', 'male', 'female')),
  parts_summary text not null default '' check (
    char_length(parts_summary) <= 200
    and parts_summary !~* '(data:image|base64,)'
  ),
  verdict_reason text not null default '' check (
    char_length(verdict_reason) <= 260
    and verdict_reason !~* '(data:image|base64,)'
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_hall_of_fame_score
  on public.hall_of_fame (top_score desc, created_at asc);

-- 5) RLS aktivieren (öffentliches Lesen, Mutationen nur über validierte RPCs)
alter table public.leaderboard enable row level security;
alter table public.ranked_matches_processed enable row level security;
alter table public.match_history enable row level security;
alter table public.hall_of_fame enable row level security;

drop policy if exists "public_read_leaderboard" on public.leaderboard;
create policy "public_read_leaderboard"
  on public.leaderboard for select using (true);

drop policy if exists "public_read_match_history" on public.match_history;
create policy "public_read_match_history"
  on public.match_history for select using (true);

drop policy if exists "public_read_hall_of_fame" on public.hall_of_fame;
create policy "public_read_hall_of_fame"
  on public.hall_of_fame for select using (true);

-- 6) Auto-Cleanup-Trigger für Match-Verlauf (FIFO max. 60 & max. 30 Tage)
create or replace function public.cleanup_match_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.match_history
  where created_at < now() - interval '30 days';

  delete from public.match_history
  where match_id in (
    select match_id from public.match_history
    order by created_at desc
    offset 60
  );

  delete from public.ranked_matches_processed
  where processed_at < now() - interval '30 days';

  delete from public.ranked_matches_processed
  where match_id in (
    select match_id from public.ranked_matches_processed
    order by processed_at desc
    offset 500
  );

  return null;
end;
$$;

drop trigger if exists trg_cleanup_match_history on public.match_history;
create trigger trg_cleanup_match_history
after insert on public.match_history
for each statement execute function public.cleanup_match_history();

-- 7) Auto-Cleanup-Trigger für Hall of Fame (Top-50 Scores bleiben geschützt!)
create or replace function public.cleanup_hall_of_fame()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.hall_of_fame
  where match_id in (
    select match_id from public.hall_of_fame
    order by top_score desc, created_at asc
    offset 50
  );
  return null;
end;
$$;

drop trigger if exists trg_cleanup_hall_of_fame on public.hall_of_fame;
create trigger trg_cleanup_hall_of_fame
after insert or update on public.hall_of_fame
for each statement execute function public.cleanup_hall_of_fame();

-- 8) RPC: Profil per UUID anlegen oder Name/Icon aktualisieren (Elo bleibt erhalten)
create or replace function public.upsert_leaderboard_profile(
  p_player_id uuid,
  p_display_name text,
  p_icon text default '🔥'
)
returns public.leaderboard
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := left(trim(regexp_replace(coalesce(p_display_name, ''), '\s+', ' ', 'g')), 20);
  v_icon text := left(trim(coalesce(nullif(p_icon, ''), '🔥')), 8);
  v_row public.leaderboard;
begin
  if p_player_id is null then
    raise exception 'invalid_player_id';
  end if;
  if char_length(v_name) < 2 then
    raise exception 'invalid_display_name';
  end if;
  if v_icon ~* '(data:|https?:|<)' or char_length(v_icon) = 0 then
    v_icon := '🔥';
  end if;

  insert into public.leaderboard (player_id, display_name, icon, elo, wins, losses, updated_at)
  values (p_player_id, v_name, v_icon, 1000, 0, 0, now())
  on conflict (player_id) do update
    set display_name = excluded.display_name,
        icon = excluded.icon,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

-- 9) RPC: Gewertetes Online-Match atomar auswerten (K=32, Anti-Replay & >=2 UUIDs)
create or replace function public.record_ranked_match(
  p_match_id text,
  p_winner_id uuid,
  p_participants jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match_id text := left(trim(coalesce(p_match_id, '')), 64);
  v_count integer;
  v_winner_exists boolean;
  v_k numeric := 32.0;
  v_item jsonb;
  v_pid uuid;
  v_name text;
  v_icon text;
  v_my_elo integer;
  v_opp_elo integer;
  v_expected numeric;
  v_actual numeric;
  v_delta_sum numeric;
  v_delta integer;
  v_new_elo integer;
  v_new_wins integer;
  v_new_losses integer;
  v_results jsonb := '[]'::jsonb;
  v_ids uuid[] := '{}';
  v_elos integer[] := '{}';
  i integer;
  j integer;
begin
  if char_length(v_match_id) < 4 or p_winner_id is null or jsonb_typeof(p_participants) <> 'array' then
    raise exception 'invalid_ranked_payload';
  end if;

  -- Idempotenz: bereits gewertetes Match nicht doppelt zählen
  insert into public.ranked_matches_processed (match_id, winner_id)
  values (v_match_id, p_winner_id)
  on conflict (match_id) do nothing;

  if not found then
    return jsonb_build_object('already_processed', true, 'results', '[]'::jsonb);
  end if;

  -- Teilnehmer validieren & anlegen (mindestens 2 eindeutige UUIDs)
  for v_item in select * from jsonb_array_elements(p_participants) limit 4 loop
    v_pid := nullif(v_item->>'player_id', '')::uuid;
    if v_pid is null or v_pid = any(v_ids) then
      continue;
    end if;
    v_name := left(trim(regexp_replace(coalesce(v_item->>'display_name', 'Spieler'), '\s+', ' ', 'g')), 20);
    if char_length(v_name) < 2 then v_name := 'Spieler'; end if;
    v_icon := left(trim(coalesce(nullif(v_item->>'icon', ''), '⚡')), 8);
    if v_icon ~* '(data:|https?:|<)' or char_length(v_icon) = 0 then v_icon := '⚡'; end if;

    insert into public.leaderboard (player_id, display_name, icon, elo, wins, losses, updated_at)
    values (v_pid, v_name, v_icon, 1000, 0, 0, now())
    on conflict (player_id) do update
      set display_name = excluded.display_name,
          icon = excluded.icon,
          updated_at = now()
    returning elo into v_my_elo;

    v_ids := array_append(v_ids, v_pid);
    v_elos := array_append(v_elos, v_my_elo);
  end loop;

  v_count := coalesce(array_length(v_ids, 1), 0);
  v_winner_exists := p_winner_id = any(v_ids);

  if v_count < 2 or not v_winner_exists then
    delete from public.ranked_matches_processed where match_id = v_match_id;
    raise exception 'need_at_least_two_distinct_players';
  end if;

  -- Pairwise Elo (funktioniert fair für 2, 3 und 4 Spieler)
  for i in 1..v_count loop
    v_pid := v_ids[i];
    v_my_elo := v_elos[i];
    v_delta_sum := 0;

    for j in 1..v_count loop
      if i = j then continue; end if;
      v_opp_elo := v_elos[j];
      v_expected := 1.0 / (1.0 + power(10.0, (v_opp_elo - v_my_elo)::numeric / 400.0));
      if v_pid = p_winner_id then
        v_actual := 1.0;
      elsif v_ids[j] = p_winner_id then
        v_actual := 0.0;
      else
        v_actual := 0.5;
      end if;
      v_delta_sum := v_delta_sum + v_k * (v_actual - v_expected);
    end loop;

    v_delta := round(v_delta_sum / greatest(v_count - 1, 1))::integer;
    if v_pid = p_winner_id and v_delta < 4 then v_delta := 4; end if;
    if v_pid <> p_winner_id and v_delta > -2 then v_delta := -2; end if;

    update public.leaderboard
      set elo = greatest(100, least(5000, elo + v_delta)),
          wins = wins + case when v_pid = p_winner_id then 1 else 0 end,
          losses = losses + case when v_pid <> p_winner_id then 1 else 0 end,
          updated_at = now()
      where player_id = v_pid
      returning elo, wins, losses into v_new_elo, v_new_wins, v_new_losses;

    v_results := v_results || jsonb_build_object(
      'player_id', v_pid,
      'elo', v_new_elo,
      'delta', v_new_elo - v_my_elo,
      'wins', v_new_wins,
      'losses', v_new_losses
    );
  end loop;

  return jsonb_build_object('already_processed', false, 'results', v_results);
end;
$$;

-- 10) RPC: Kompakten Verlauf + Hall-of-Fame-Rekord speichern (ohne Bilder!)
create or replace function public.save_match_summary(
  p_match_id text,
  p_mode text,
  p_filter text,
  p_player_count integer,
  p_players jsonb,
  p_winner_name text,
  p_ai_winner text,
  p_verdict_reason text,
  p_top_score numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match_id text := left(trim(coalesce(p_match_id, '')), 64);
  v_mode text := case when p_mode = 'online' then 'online' else 'local' end;
  v_filter text := case when p_filter in ('male', 'female') then p_filter else 'all' end;
  v_count integer := greatest(2, least(4, coalesce(p_player_count, 2)));
  v_winner text := left(trim(coalesce(p_winner_name, '')), 24);
  v_ai_win text := left(trim(coalesce(p_ai_winner, 'tie')), 8);
  v_reason text := left(trim(coalesce(p_verdict_reason, '')), 260);
  v_score numeric(3,1) := greatest(0, least(10, round(coalesce(p_top_score, 0), 1)));
  v_parts text := '';
begin
  if char_length(v_match_id) < 4 then
    return;
  end if;
  if v_reason ~* '(data:image|base64,)' then
    v_reason := '';
  end if;
  if p_players::text ~* '(data:image|base64,)' then
    raise exception 'media_not_allowed';
  end if;

  insert into public.match_history (
    match_id, mode, filter, player_count, players,
    winner_name, ai_winner, verdict_reason, top_score
  ) values (
    v_match_id, v_mode, v_filter, v_count, coalesce(p_players, '[]'::jsonb),
    v_winner, v_ai_win, v_reason, v_score
  )
  on conflict (match_id) do update
    set winner_name = excluded.winner_name,
        ai_winner = excluded.ai_winner,
        verdict_reason = excluded.verdict_reason,
        top_score = greatest(public.match_history.top_score, excluded.top_score);

  if v_score > 0 then
    select left(coalesce(string_agg(pl->>'parts', ' | '), ''), 200)
      into v_parts
      from jsonb_array_elements(coalesce(p_players, '[]'::jsonb)) pl;

    insert into public.hall_of_fame (
      match_id, winner_name, top_score, mode, filter, parts_summary, verdict_reason
    ) values (
      v_match_id, v_winner, v_score, v_mode, v_filter, coalesce(v_parts, ''), v_reason
    )
    on conflict (match_id) do update
      set winner_name = excluded.winner_name,
          top_score = greatest(public.hall_of_fame.top_score, excluded.top_score),
          verdict_reason = excluded.verdict_reason;
  end if;
end;
$$;

grant execute on function public.upsert_leaderboard_profile(uuid, text, text) to anon, authenticated;
grant execute on function public.record_ranked_match(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.save_match_summary(text, text, text, integer, jsonb, text, text, text, numeric) to anon, authenticated;
