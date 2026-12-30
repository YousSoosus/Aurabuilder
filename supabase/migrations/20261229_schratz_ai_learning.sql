-- ============================================================================
-- Aura Builder / Schratz-AI: Kompakte Lern-Tabelle für Spieler-Votings (FIFO)
-- Einmalig im Supabase SQL Editor ausführen.
-- Speichert KEINE Bilder/Base64, nur kompakte Stil-/Farb-/Abweichungssignale.
-- Feste Obergrenze: maximal die neuesten 40 Einträge (max. 30 Tage).
-- ============================================================================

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

-- RLS aktivieren: öffentliches Lesen der anonymen Stil-Statistik,
-- Schreiben ausschließlich über validierte RPC.
alter table public.schratz_vote_signals enable row level security;

drop policy if exists "public_read_schratz_vote_signals" on public.schratz_vote_signals;
create policy "public_read_schratz_vote_signals"
  on public.schratz_vote_signals for select using (true);

-- Auto-Cleanup-Trigger: FIFO maximal 40 Zeilen & maximal 30 Tage alt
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

-- Validierte RPC zum Speichern eines einzelnen kompakten Lern-Signals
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
    match_id,
    filter,
    agreed_with_ai,
    outcome_type,
    winner_style,
    loser_style,
    ai_favorite_score,
    ai_vote_winner_score
  ) values (
    v_match_id,
    v_filter,
    p_agreed_with_ai,
    v_outcome,
    v_win,
    v_lose,
    v_ai_fav,
    v_ai_win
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

grant execute on function public.record_vote_learning_signal(text, text, boolean, text, text, text, numeric, numeric) to anon, authenticated;
