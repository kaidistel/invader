begin;
-- starts_at is the shared session deadline, not the individual match time.
-- Only change read access; ownership and deadline checks on writes stay intact.
alter policy darts27_read_tips on public.darts27_tips using (
  user_id = (select auth.uid()) or exists (
    select 1
    from public.darts27_matches m
    where m.id = darts27_tips.match_id
      and m.starts_at <= statement_timestamp()
  )
);
commit;
