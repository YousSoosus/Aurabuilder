-- ============================================================================
-- Aura Builder: Elo komplett entfernen + Running-Average + Hall of Fame (FIFO 50 / Top 50)
-- Einmalig im Supabase SQL Editor ausführen.
--
-- Was dieses Script macht:
--   1. Entfernt das komplette Elo-System (Funktionen & Tabellen)
--   2. Behält UUID-basierte Persistenz (player_profiles) & FIFO-Auto-Cleanup
--   3. Fügt Infinite Running-Average (nur rating_sum + rating_count) für
--      jeden Charakter und jedes Piece (head|hair|torso|arms|legs) hinzu
--   4. Fügt Hall of Fame (2 Listen, NUR Piece-IDs – keine Bilder/Base64!) hinzu:
--        - recent_builds   (Letzte 50 erstellte Charaktere, FIFO)
--        - favorite_builds (Schratz-AI Favorites, Top 50 nach Score)
--   5. Idempotente RPC record_schratz_ratings + geschützte Lern-Tabelle
--   6. Strikte Trennung: Seltenheitsstufen (Gewöhnlich..Aura-Gott) fließen
--      niemals in rating_sum/rating_count oder Schratz-AI ein und werden
--      niemals durch Average-Ratings verändert.
--   7. Strikter Live-Only-Schutz: Fallbacks / Nicht-Vision-Ergebnisse werden
--      vor rated_matches_processed abgewiesen (verbrauchen keine Match-ID!).
-- ============================================================================

-- 1) Elo-Altlasten vollständig entfernen
drop function if exists public.record_ranked_match(text, uuid, jsonb);
drop function if exists public.upsert_leaderboard_profile(uuid, text, text);
drop table if exists public.ranked_matches_processed cascade;
drop table if exists public.leaderboard cascade;
drop table if exists public.hall_of_fame cascade;

-- 2) Persistente UUID-Profile (ohne Elo, ohne Wins/Losses)
create table if not exists public.player_profiles (
  player_id uuid primary key,
  display_name text not null check (char_length(trim(display_name)) between 2 and 20),
  icon text not null default '🔥' check (
    char_length(icon) between 1 and 8
    and icon !~* '(data:|https?:|<)'
  ),
  updated_at timestamptz not null default now()
);

-- 3) Infinite Running-Average pro Charakter (minimaler Speicher: genau 2 Zahlen!)
create table if not exists public.character_ratings (
  character_id text primary key check (char_length(trim(character_id)) between 1 and 40),
  rating_sum double precision not null default 0 check (rating_sum >= 0),
  rating_count integer not null default 0 check (rating_count >= 0),
  updated_at timestamptz not null default now()
);

-- 4) Infinite Running-Average pro Piece (Charakter x Slot)
create table if not exists public.piece_ratings (
  character_id text not null check (char_length(trim(character_id)) between 1 and 40),
  slot text not null check (slot in ('head', 'hair', 'torso', 'arms', 'legs')),
  rating_sum double precision not null default 0 check (rating_sum >= 0),
  rating_count integer not null default 0 check (rating_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (character_id, slot)
);

-- 5) Hall of Fame Liste A: Letzte 50 erstellte Charaktere (FIFO, nur Piece-IDs)
create table if not exists public.recent_builds (
  build_id text primary key check (char_length(build_id) between 4 and 80),
  creator_name text not null default 'Spieler' check (
    char_length(creator_name) <= 28
    and creator_name !~* '(data:image|base64,)'
  ),
  head text check (head is null or char_length(head) <= 40),
  hair text check (hair is null or char_length(hair) <= 40),
  torso text check (torso is null or char_length(torso) <= 40),
  arms text check (arms is null or char_length(arms) <= 40),
  legs text check (legs is null or char_length(legs) <= 40),
  score numeric(3,1) not null check (score between 0 and 10),
  mode text not null default 'local' check (mode in ('local', 'online')),
  filter text not null default 'all' check (filter in ('all', 'male', 'female')),
  verdict_reason text not null default '' check (
    char_length(verdict_reason) <= 240
    and verdict_reason !~* '(data:image|base64,)'
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_recent_builds_created
  on public.recent_builds (created_at desc);

-- 6) Hall of Fame Liste B: Schratz-AI Favorites (Top 50 höchste Scores, nur Piece-IDs)
create table if not exists public.favorite_builds (
  build_id text primary key check (char_length(build_id) between 4 and 80),
  creator_name text not null default 'Spieler' check (
    char_length(creator_name) <= 28
    and creator_name !~* '(data:image|base64,)'
  ),
  head text check (head is null or char_length(head) <= 40),
  hair text check (hair is null or char_length(hair) <= 40),
  torso text check (torso is null or char_length(torso) <= 40),
  arms text check (arms is null or char_length(arms) <= 40),
  legs text check (legs is null or char_length(legs) <= 40),
  score numeric(3,1) not null check (score between 0 and 10),
  mode text not null default 'local' check (mode in ('local', 'online')),
  filter text not null default 'all' check (filter in ('all', 'male', 'female')),
  verdict_reason text not null default '' check (
    char_length(verdict_reason) <= 240
    and verdict_reason !~* '(data:image|base64,)'
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_favorite_builds_score
  on public.favorite_builds (score desc, created_at asc);

-- 7) Idempotenz-Quittungen für Bewertungen (verhindert Doppelzählung Client + Edge Function)
create table if not exists public.rated_matches_processed (
  match_id text primary key check (char_length(match_id) between 4 and 80),
  processed_at timestamptz not null default now()
);

-- 8) Bestehende Tabellen sicherstellen: Match-Verlauf (FIFO 60) & Schratz-AI Lernsignale (FIFO 40)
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

create table if not exists public.schratz_vote_signals (
  match_id text primary key check (char_length(match_id) between 4 and 64),
  filter text not null default 'all' check (filter in ('all', 'male', 'female')),
  agreed_with_ai boolean,
  outcome_type text not null default 'vote' check (outcome_type in ('vote', 'ai_tiebreak')),
  winner_style text not null default '' check (
    char_length(winner_style) <= 140
    and winner_style !~* '(data:image|base64,|https?://|<|>)'
  ),
  loser_style text not null default '' check (
    char_length(loser_style) <= 140
    and loser_style !~* '(data:image|base64,|https?://|<|>)'
  ),
  ai_favorite_score numeric(3,1) check (ai_favorite_score is null or (ai_favorite_score between 0 and 10)),
  ai_vote_winner_score numeric(3,1) check (ai_vote_winner_score is null or (ai_vote_winner_score between 0 and 10)),
  created_at timestamptz not null default now()
);

create index if not exists idx_schratz_vote_signals_created
  on public.schratz_vote_signals (created_at desc);

-- 9) RLS aktivieren (öffentliches Lesen, Schreiben nur über validierte RPCs)
alter table public.player_profiles enable row level security;
alter table public.character_ratings enable row level security;
alter table public.piece_ratings enable row level security;
alter table public.recent_builds enable row level security;
alter table public.favorite_builds enable row level security;
alter table public.rated_matches_processed enable row level security;
alter table public.match_history enable row level security;
alter table public.schratz_vote_signals enable row level security;

drop policy if exists "public_read_player_profiles" on public.player_profiles;
create policy "public_read_player_profiles"
  on public.player_profiles for select using (true);

drop policy if exists "public_read_character_ratings" on public.character_ratings;
create policy "public_read_character_ratings"
  on public.character_ratings for select using (true);

drop policy if exists "public_read_piece_ratings" on public.piece_ratings;
create policy "public_read_piece_ratings"
  on public.piece_ratings for select using (true);

drop policy if exists "public_read_recent_builds" on public.recent_builds;
create policy "public_read_recent_builds"
  on public.recent_builds for select using (true);

drop policy if exists "public_read_favorite_builds" on public.favorite_builds;
create policy "public_read_favorite_builds"
  on public.favorite_builds for select using (true);

drop policy if exists "public_read_match_history" on public.match_history;
create policy "public_read_match_history"
  on public.match_history for select using (true);

drop policy if exists "public_read_schratz_vote_signals" on public.schratz_vote_signals;
create policy "public_read_schratz_vote_signals"
  on public.schratz_vote_signals for select using (true);

-- 10) FIFO-Auto-Cleanup-Trigger
create or replace function public.cleanup_recent_builds()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.recent_builds
  where build_id in (
    select build_id from public.recent_builds
    order by created_at desc
    offset 50
  );
  return null;
end;
$$;

drop trigger if exists trg_cleanup_recent_builds on public.recent_builds;
create trigger trg_cleanup_recent_builds
after insert or update on public.recent_builds
for each statement execute function public.cleanup_recent_builds();

create or replace function public.cleanup_favorite_builds()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.favorite_builds
  where build_id in (
    select build_id from public.favorite_builds
    order by score desc, created_at asc
    offset 50
  );
  return null;
end;
$$;

drop trigger if exists trg_cleanup_favorite_builds on public.favorite_builds;
create trigger trg_cleanup_favorite_builds
after insert or update on public.favorite_builds
for each statement execute function public.cleanup_favorite_builds();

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

  delete from public.rated_matches_processed
  where processed_at < now() - interval '30 days';

  delete from public.rated_matches_processed
  where match_id in (
    select match_id from public.rated_matches_processed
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

create or replace function public.cleanup_schratz_vote_signals()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.schratz_vote_signals
  where created_at < now() - interval '30 days';

  delete from public.schratz_vote_signals
  where match_id in (
    select match_id from public.schratz_vote_signals
    order by created_at desc
    offset 40
  );

  return null;
end;
$$;

drop trigger if exists trg_cleanup_schratz_vote_signals on public.schratz_vote_signals;
create trigger trg_cleanup_schratz_vote_signals
after insert or update on public.schratz_vote_signals
for each statement execute function public.cleanup_schratz_vote_signals();

-- 11) RPC: UUID-Profil anlegen/aktualisieren (ohne Elo!)
create or replace function public.upsert_player_profile(
  p_player_id uuid,
  p_display_name text,
  p_icon text default '🔥'
)
returns public.player_profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := left(trim(regexp_replace(coalesce(p_display_name, ''), '\s+', ' ', 'g')), 20);
  v_icon text := left(trim(coalesce(nullif(p_icon, ''), '🔥')), 8);
  v_row public.player_profiles;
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

  insert into public.player_profiles (player_id, display_name, icon, updated_at)
  values (p_player_id, v_name, v_icon, now())
  on conflict (player_id) do update
    set display_name = excluded.display_name,
        icon = excluded.icon,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

-- 12) RPC: Schratz-AI Running-Average + Hall of Fame (idempotent, NUR echte Live-Vision, speichert NUR IDs!)
--     Seltenheitsstufen sind zu 100 % von rating_sum/rating_count getrennt.
--     Alte 4-Argument-Signatur entfernen, um PostgREST-Overload-Konflikte zu vermeiden.
drop function if exists public.record_schratz_ratings(text, text, text, jsonb);

create or replace function public.record_schratz_ratings(
  p_match_id text,
  p_mode text default 'local',
  p_filter text default 'all',
  p_entries jsonb default '[]'::jsonb,
  p_source text default 'supabase-judge-vision',
  p_is_fallback boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match_id text := left(trim(coalesce(p_match_id, '')), 80);
  v_mode text := case when p_mode = 'online' then 'online' else 'local' end;
  v_filter text := case when p_filter in ('male', 'female') then p_filter else 'all' end;
  v_source text := trim(coalesce(p_source, ''));
  v_entry jsonb;
  v_score numeric(3,1);
  v_creator text;
  v_reason text;
  v_seat integer;
  v_build_id text;
  v_head text;
  v_hair text;
  v_torso text;
  v_arms text;
  v_legs text;
  v_slot text;
  v_char_id text;
  v_seen_chars text[];
  v_updated integer := 0;
begin
  -- Strikte Regel: Nur echte Live-Vision-Bewertungen zählen (VOR rated_matches_processed prüfen!)
  if coalesce(p_is_fallback, true) = true or v_source <> 'supabase-judge-vision' then
    return jsonb_build_object(
      'ok', false,
      'skipped', true,
      'reason', 'fallback_or_non_vision',
      'updated', 0
    );
  end if;

  if char_length(v_match_id) < 4 or jsonb_typeof(p_entries) <> 'array' or jsonb_array_length(p_entries) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_payload', 'updated', 0);
  end if;

  if p_entries::text ~* '(data:image|base64,)' then
    raise exception 'media_not_allowed';
  end if;

  -- Idempotenz: erst die ERSTE echte Live-Bewertung eines Matches wird gezählt & sperrt die Match-ID
  insert into public.rated_matches_processed (match_id)
  values (v_match_id)
  on conflict (match_id) do nothing;

  if not found then
    return jsonb_build_object('ok', true, 'already_processed', true, 'updated', 0);
  end if;

  for v_entry in select * from jsonb_array_elements(p_entries) limit 4 loop
    begin
      v_score := greatest(0, least(10, round((v_entry->>'score')::numeric, 1)));
    exception when others then
      continue;
    end;

    v_seat := greatest(1, least(4, coalesce((v_entry->>'player')::integer, v_updated + 1)));
    v_build_id := left(v_match_id || '::p' || v_seat::text, 80);
    v_creator := left(trim(regexp_replace(coalesce(v_entry->>'creator_name', v_entry->>'name', 'Spieler'), '[\r\n\t<>`{}]+', ' ', 'g')), 28);
    if v_creator = '' then v_creator := 'Spieler'; end if;
    v_reason := left(trim(regexp_replace(coalesce(v_entry->>'verdict_reason', v_entry->>'critique', ''), '[\r\n\t<>`{}]+', ' ', 'g')), 240);

    v_head  := nullif(left(trim(coalesce(v_entry->'slots'->>'head',  v_entry->>'head',  '')), 40), '');
    v_hair  := nullif(left(trim(coalesce(v_entry->'slots'->>'hair',  v_entry->>'hair',  '')), 40), '');
    v_torso := nullif(left(trim(coalesce(v_entry->'slots'->>'torso', v_entry->>'torso', '')), 40), '');
    v_arms  := nullif(left(trim(coalesce(v_entry->'slots'->>'arms',  v_entry->>'arms',  '')), 40), '');
    v_legs  := nullif(left(trim(coalesce(v_entry->'slots'->>'legs',  v_entry->>'legs',  '')), 40), '');

    -- Piece-Running-Average (jeder Slot einzeln)
    v_seen_chars := '{}';
    for v_slot, v_char_id in
      select * from (values
        ('head', v_head),
        ('hair', v_hair),
        ('torso', v_torso),
        ('arms', v_arms),
        ('legs', v_legs)
      ) as t(slot, char_id)
      where t.char_id is not null
    loop
      insert into public.piece_ratings (character_id, slot, rating_sum, rating_count, updated_at)
      values (v_char_id, v_slot, v_score::double precision, 1, now())
      on conflict (character_id, slot) do update
        set rating_sum = public.piece_ratings.rating_sum + excluded.rating_sum,
            rating_count = public.piece_ratings.rating_count + 1,
            updated_at = now();

      if not (v_char_id = any(v_seen_chars)) then
        v_seen_chars := array_append(v_seen_chars, v_char_id);
      end if;
    end loop;

    -- Charakter-Running-Average (jeder beteiligte Charakter zählt genau 1x pro Build)
    foreach v_char_id in array v_seen_chars loop
      insert into public.character_ratings (character_id, rating_sum, rating_count, updated_at)
      values (v_char_id, v_score::double precision, 1, now())
      on conflict (character_id) do update
        set rating_sum = public.character_ratings.rating_sum + excluded.rating_sum,
            rating_count = public.character_ratings.rating_count + 1,
            updated_at = now();
    end loop;

    -- Hall of Fame (nur speichern, wenn mind. 1 echtes Piece vorhanden ist)
    if array_length(v_seen_chars, 1) > 0 then
      insert into public.recent_builds (
        build_id, creator_name, head, hair, torso, arms, legs,
        score, mode, filter, verdict_reason, created_at
      ) values (
        v_build_id, v_creator, v_head, v_hair, v_torso, v_arms, v_legs,
        v_score, v_mode, v_filter, v_reason, now()
      )
      on conflict (build_id) do update
        set score = excluded.score,
            creator_name = excluded.creator_name,
            verdict_reason = excluded.verdict_reason,
            created_at = now();

      insert into public.favorite_builds (
        build_id, creator_name, head, hair, torso, arms, legs,
        score, mode, filter, verdict_reason, created_at
      ) values (
        v_build_id, v_creator, v_head, v_hair, v_torso, v_arms, v_legs,
        v_score, v_mode, v_filter, v_reason, now()
      )
      on conflict (build_id) do update
        set score = greatest(public.favorite_builds.score, excluded.score),
            creator_name = excluded.creator_name,
            verdict_reason = excluded.verdict_reason;

      v_updated := v_updated + 1;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'already_processed', false, 'updated', v_updated);
end;
$$;

-- 13) RPC: Kompakter Match-Verlauf (ohne Bilder, ohne alte hall_of_fame Tabelle)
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
end;
$$;

-- 14) RPC: Geschütztes Schratz-AI Lernsignal (FIFO 40)
create or replace function public.record_vote_learning_signal(
  p_match_id text,
  p_filter text,
  p_agreed_with_ai boolean,
  p_outcome_type text,
  p_winner_style text,
  p_loser_style text,
  p_ai_favorite_score numeric default null,
  p_ai_vote_winner_score numeric default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match_id text := left(trim(coalesce(p_match_id, '')), 64);
  v_filter text := case when p_filter in ('male', 'female') then p_filter else 'all' end;
  v_outcome text := case when p_outcome_type = 'ai_tiebreak' then 'ai_tiebreak' else 'vote' end;
  v_win text := left(trim(regexp_replace(coalesce(p_winner_style, ''), '[\r\n\t<>`{}]+', ' ', 'g')), 140);
  v_lose text := left(trim(regexp_replace(coalesce(p_loser_style, ''), '[\r\n\t<>`{}]+', ' ', 'g')), 140);
  v_ai_fav numeric(3,1) := case
    when p_ai_favorite_score is null then null
    else greatest(0, least(10, round(p_ai_favorite_score, 1)))
  end;
  v_ai_win numeric(3,1) := case
    when p_ai_vote_winner_score is null then null
    else greatest(0, least(10, round(p_ai_vote_winner_score, 1)))
  end;
begin
  if char_length(v_match_id) < 4 then
    return;
  end if;

  if v_win ~* '(data:image|base64,|https?://)' or v_lose ~* '(data:image|base64,|https?://)' then
    raise exception 'media_not_allowed';
  end if;

  insert into public.schratz_vote_signals (
    match_id, filter, agreed_with_ai, outcome_type,
    winner_style, loser_style, ai_favorite_score, ai_vote_winner_score
  ) values (
    v_match_id, v_filter, p_agreed_with_ai, v_outcome,
    v_win, v_lose, v_ai_fav, v_ai_win
  )
  on conflict (match_id) do update
    set filter = excluded.filter,
        agreed_with_ai = coalesce(excluded.agreed_with_ai, public.schratz_vote_signals.agreed_with_ai),
        outcome_type = excluded.outcome_type,
        winner_style = case when excluded.winner_style <> '' then excluded.winner_style else public.schratz_vote_signals.winner_style end,
        loser_style = case when excluded.loser_style <> '' then excluded.loser_style else public.schratz_vote_signals.loser_style end,
        ai_favorite_score = coalesce(excluded.ai_favorite_score, public.schratz_vote_signals.ai_favorite_score),
        ai_vote_winner_score = coalesce(excluded.ai_vote_winner_score, public.schratz_vote_signals.ai_vote_winner_score),
        created_at = now();
end;
$$;

-- 15) Rechte freigeben
grant execute on function public.upsert_player_profile(uuid, text, text) to anon, authenticated, service_role;
grant execute on function public.record_schratz_ratings(text, text, text, jsonb, text, boolean) to anon, authenticated, service_role;
grant execute on function public.save_match_summary(text, text, text, integer, jsonb, text, text, text, numeric) to anon, authenticated, service_role;
grant execute on function public.record_vote_learning_signal(text, text, boolean, text, text, text, numeric, numeric) to anon, authenticated, service_role;
