create table public.movie_park_spielo_tickets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ticket_count integer not null check (ticket_count >= 0)
);

alter table public.movie_park_spielo_tickets enable row level security;
revoke all on public.movie_park_spielo_tickets from public, anon, authenticated;
grant select, insert, update on public.movie_park_spielo_tickets to authenticated;
create policy "Own Spielo ticket balance" on public.movie_park_spielo_tickets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

alter table public.park_days
  add column spielo_seconds integer not null default 0,
  add column spielo_started_at timestamptz,
  add constraint park_days_spielo_valid check (
    spielo_seconds >= 0 and
    (park_slug = 'movie-park-germany' or
      (spielo_seconds = 0 and spielo_started_at is null)) and
    (spielo_started_at is null or (ended_at is null and spielo_started_at >= started_at))
  );

-- Stop a running timer when the visit ends, including from older app versions.
-- Keeping the total and clearing the start also makes reopening start paused.
create function public.finish_movie_park_spielo_timer() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if new.ended_at is not null and old.ended_at is null
     and old.park_slug = 'movie-park-germany' and old.spielo_started_at is not null then
    new.spielo_seconds := old.spielo_seconds + greatest(0,
      floor(extract(epoch from (new.ended_at - old.spielo_started_at))))::integer;
    new.spielo_started_at := null;
  end if;
  return new;
end;
$$;

create trigger finish_movie_park_spielo_timer
  before update of ended_at on public.park_days
  for each row execute function public.finish_movie_park_spielo_timer();

revoke all on function public.finish_movie_park_spielo_timer() from public, anon, authenticated;
