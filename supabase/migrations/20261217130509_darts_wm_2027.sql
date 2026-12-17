begin;
create table public.darts27_matches (
  id smallint primary key,
  round_no smallint not null check (round_no between 1 and 7),
  slot smallint not null check (slot > 0),
  sets_to_win smallint not null check (sets_to_win between 3 and 7),
  home_seed text,
  away_seed text,
  home_from smallint references public.darts27_matches(id),
  away_from smallint references public.darts27_matches(id),
  starts_at timestamptz,
  session_order smallint,
  home_score smallint,
  away_score smallint,
  unique (round_no, slot),
  unique (starts_at, session_order),
  check (num_nonnulls(home_seed, home_from) = 1 and num_nonnulls(away_seed, away_from) = 1),
  check ((home_score is null and away_score is null) or (
    home_score is not null and away_score is not null and home_score between 0 and sets_to_win
    and away_score between 0 and sets_to_win and greatest(home_score, away_score) = sets_to_win
    and home_score <> away_score and starts_at is not null
  ))
);
create table public.darts27_players (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  nickname text not null check (nickname = btrim(nickname) and char_length(nickname) between 2 and 24)
);
create table public.darts27_tips (
  user_id uuid not null default auth.uid() references public.darts27_players(user_id) on delete cascade,
  match_id smallint not null references public.darts27_matches(id),
  home_score smallint not null check (home_score between 0 and 7),
  away_score smallint not null check (away_score between 0 and 7),
  primary key(user_id, match_id)
);
create index darts27_tips_match_idx on public.darts27_tips(match_id);
alter table public.darts27_matches enable row level security;
alter table public.darts27_players enable row level security;
alter table public.darts27_tips enable row level security;
revoke all on public.darts27_matches, public.darts27_players, public.darts27_tips from public, anon, authenticated;
grant select on public.darts27_matches to anon, authenticated;
grant select, insert(nickname), update(nickname) on public.darts27_players to authenticated;
grant select, insert(match_id,home_score,away_score), update(home_score,away_score) on public.darts27_tips to authenticated;

create policy darts27_read_matches on public.darts27_matches for select to anon, authenticated using (true);
create policy darts27_read_players on public.darts27_players for select to authenticated using (true);
create policy darts27_join on public.darts27_players for insert to authenticated with check (user_id = (select auth.uid()));
create policy darts27_rename on public.darts27_players for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy darts27_read_tips on public.darts27_tips for select to authenticated using (
  user_id = (select auth.uid()) or exists (
    select 1 from public.darts27_matches m where m.id = match_id and m.home_score is not null and m.starts_at <= now()
  )
);
-- Enforce the deadline on the database clock, not the browser.
create function public.darts27_validate_tip() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare m public.darts27_matches%rowtype;
begin
  select * into m from public.darts27_matches where id = new.match_id;
  if not found or m.starts_at is null or m.starts_at <= clock_timestamp() or m.home_score is not null then
    raise exception 'Die Tipprunde ist nicht offen.' using errcode = '23514';
  end if;
  if (m.home_from is not null and not exists(select 1 from public.darts27_matches p where p.id=m.home_from and p.home_score is not null))
   or (m.away_from is not null and not exists(select 1 from public.darts27_matches p where p.id=m.away_from and p.home_score is not null))
   or greatest(new.home_score,new.away_score) <> m.sets_to_win or new.home_score = new.away_score then
    raise exception 'Paarung oder Satzstand ist ungültig.' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.darts27_validate_tip() from public, anon, authenticated;
create trigger darts27_tip_is_open before insert or update on public.darts27_tips
  for each row execute function public.darts27_validate_tip();
create policy darts27_create_tip on public.darts27_tips for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy darts27_update_tip on public.darts27_tips for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create view public.darts27_standings with (security_invoker = true) as
select p.user_id, p.nickname, coalesce(sum(case
  when t.home_score=m.home_score and t.away_score=m.away_score then 3
  when (t.home_score>t.away_score)=(m.home_score>m.away_score) then 1
  else 0 end),0)::integer as points,
  count(*) filter (where t.home_score=m.home_score and t.away_score=m.away_score)::integer as exact
from public.darts27_players p
left join (public.darts27_tips t join public.darts27_matches m on m.id=t.match_id and m.home_score is not null and m.starts_at <= now())
  on t.user_id=p.user_id
group by p.user_id,p.nickname;
revoke all on public.darts27_standings from public, anon, authenticated;
grant select on public.darts27_standings to authenticated;
insert into public.darts27_matches (id, round_no, slot, sets_to_win, home_seed, away_seed, home_from, away_from, starts_at, session_order, home_score, away_score) values
  (1, 1, 1, 3, 'Luke Littler', 'Christian Kist', null, null, '2026-12-11T19:00:00Z', 3, 3, 0),
  (2, 1, 2, 3, 'Maik Kuivenhoven', 'Adam Sevada', null, null, '2026-12-12T19:00:00Z', 1, 2, 3),
  (3, 1, 3, 3, 'Joe Cullen', 'Tommy Morris', null, null, '2026-12-11T19:00:00Z', 1, 3, 1),
  (4, 1, 4, 3, 'Scott Williams', 'Jeffrey de Zwaan', null, null, '2026-12-12T12:30:00Z', 1, 3, 0),
  (5, 1, 5, 3, 'Chris Dobey', 'Cor Dekker', null, null, '2026-12-13T12:30:00Z', 4, 2, 3),
  (6, 1, 6, 3, 'Ian White', 'Kam Weng Cheng', null, null, '2026-12-13T12:30:00Z', 1, 3, 0),
  (7, 1, 7, 3, 'Kevin Doets', 'Dawid Herberg', null, null, '2026-12-16T12:30:00Z', 3, 3, 0),
  (8, 1, 8, 3, 'Connor Scutt', 'Carl Wilson', null, null, '2026-12-13T12:30:00Z', 2, 3, 1),
  (9, 1, 9, 3, 'James Wade', 'Beau Greaves', null, null, '2026-12-12T19:00:00Z', 3, 0, 3),
  (10, 1, 10, 3, 'Gabriel Clemens', 'Mal Cuming', null, null, '2026-12-12T19:00:00Z', 4, 3, 2),
  (11, 1, 11, 3, 'Cameron Menzies', 'Jack Drayton', null, null, '2026-12-12T12:30:00Z', 2, 0, 3),
  (12, 1, 12, 3, 'Jeffrey de Graaf', 'David Fidler', null, null, '2026-12-11T19:00:00Z', 4, 3, 0),
  (13, 1, 13, 3, 'Nathan Aspinall', 'Jimmy van Schie', null, null, '2026-12-19T19:00:00Z', 3, null, null),
  (14, 1, 14, 3, 'Callan Rydz', 'Kaya Baysal', null, null, '2026-12-12T12:30:00Z', 3, 3, 0),
  (15, 1, 15, 3, 'Rob Cross', 'Derek Coulson', null, null, '2026-12-14T19:00:00Z', 2, 3, 0),
  (16, 1, 16, 3, 'Ricardo Pietreczko', 'Daniel Klose', null, null, '2026-12-19T19:00:00Z', 2, null, null),
  (17, 1, 17, 3, 'Luke Humphries', 'Owen Bates', null, null, '2026-12-16T19:00:00Z', 3, 3, 0),
  (18, 1, 18, 3, 'Bradley Brooks', 'Paul Krohne', null, null, '2026-12-17T19:00:00Z', 1, null, null),
  (19, 1, 19, 3, 'William O’Connor', 'Lihao Wen', null, null, '2026-12-18T19:00:00Z', 4, null, null),
  (20, 1, 20, 3, 'Ritchie Edhouse', 'Darius Labanauskas', null, null, '2026-12-17T12:30:00Z', 2, null, null),
  (21, 1, 21, 3, 'Josh Rock', 'Adam Gawlas', null, null, '2026-12-16T12:30:00Z', 4, 1, 3),
  (22, 1, 22, 3, 'James Hurrell', 'Charlie Manby', null, null, '2026-12-15T19:00:00Z', 2, 2, 3),
  (23, 1, 23, 3, 'Jermaine Wattimena', 'Jesus Salate', null, null, '2026-12-17T19:00:00Z', 2, null, null),
  (24, 1, 24, 3, 'Ricky Evans', 'Darryl Pilgrim', null, null, '2026-12-17T19:00:00Z', 4, null, null),
  (25, 1, 25, 3, 'Jonny Clayton', 'Joe Hunt', null, null, '2026-12-15T19:00:00Z', 3, 2, 3),
  (26, 1, 26, 3, 'Cristo Reyes', 'Archie Self', null, null, '2026-12-15T19:00:00Z', 1, 1, 3),
  (27, 1, 27, 3, 'Andrew Gilding', 'Lok Yin Lee', null, null, '2026-12-13T12:30:00Z', 3, 3, 0),
  (28, 1, 28, 3, 'Kim Huybrechts', 'Haruki Muramatsu', null, null, '2026-12-14T19:00:00Z', 1, 0, 3),
  (29, 1, 29, 3, 'Martin Schindler', 'Mario Vandenbogaerde', null, null, '2026-12-18T12:30:00Z', 4, null, null),
  (30, 1, 30, 3, 'Karel Sedlacek', 'David Munyua', null, null, '2026-12-16T19:00:00Z', 1, 3, 0),
  (31, 1, 31, 3, 'Krzysztof Ratajski', 'Jim Long', null, null, '2026-12-19T12:30:00Z', 3, null, null),
  (32, 1, 32, 3, 'Sebastian Bialecki', 'Christian Perez', null, null, '2026-12-16T12:30:00Z', 1, 1, 3),
  (33, 1, 33, 3, 'Gian van Veen', 'Fred Krueger', null, null, '2026-12-13T19:00:00Z', 3, 3, 0),
  (34, 1, 34, 3, 'Peter Wright', 'Henry Coates', null, null, '2026-12-18T12:30:00Z', 3, null, null),
  (35, 1, 35, 3, 'Daryl Gurney', 'Andras Borbely', null, null, '2026-12-15T12:30:00Z', 2, 3, 0),
  (36, 1, 36, 3, 'Mensur Suljovic', 'Stef Kosters', null, null, '2026-12-17T12:30:00Z', 1, null, null),
  (37, 1, 37, 3, 'Danny Noppert', 'Brayden Hall', null, null, '2026-12-19T12:30:00Z', 4, null, null),
  (38, 1, 38, 3, 'Justin Hood', 'Daniel Larsson', null, null, '2026-12-15T12:30:00Z', 1, 3, 1),
  (39, 1, 39, 3, 'Gary Anderson', 'Jurjen van der Velde', null, null, '2026-12-13T19:00:00Z', 4, 3, 0),
  (40, 1, 40, 3, 'Michael Smith', 'Brody Klinge', null, null, '2026-12-14T19:00:00Z', 4, 3, 0),
  (41, 1, 41, 3, 'Ross Smith', 'Rusty Jake Rodriguez', null, null, '2026-12-14T19:00:00Z', 3, 3, 1),
  (42, 1, 42, 3, 'Rob Owen', 'David Cameron', null, null, '2026-12-16T12:30:00Z', 2, 3, 0),
  (43, 1, 43, 3, 'Niels Zonneveld', 'Gary Mawson', null, null, '2026-12-12T19:00:00Z', 2, 3, 0),
  (44, 1, 44, 3, 'Madars Razma', 'Paolo Nebrida', null, null, '2026-12-13T19:00:00Z', 1, 1, 3),
  (45, 1, 45, 3, 'Stephen Bunting', 'Motomu Sakai', null, null, '2026-12-17T12:30:00Z', 4, null, null),
  (46, 1, 46, 3, 'Lukas Wenig', 'Vicky Pruim', null, null, '2026-12-13T19:00:00Z', 2, 3, 0),
  (47, 1, 47, 3, 'Dirk van Duijvenbode', 'Rudi van Staden', null, null, '2026-12-17T12:30:00Z', 3, null, null),
  (48, 1, 48, 3, 'Raymond van Barneveld', 'Gemma Hayter', null, null, '2026-12-16T19:00:00Z', 2, 3, 1),
  (49, 1, 49, 3, 'Gerwyn Price', 'Raymond Smith', null, null, '2026-12-17T19:00:00Z', 3, null, null),
  (50, 1, 50, 3, 'Alan Soutar', 'Alexander Merkx', null, null, '2026-12-15T12:30:00Z', 3, 3, 0),
  (51, 1, 51, 3, 'Niko Springer', 'Tom Bissell', null, null, '2026-12-16T19:00:00Z', 4, 3, 2),
  (52, 1, 52, 3, 'Brendan Dolan', 'Ryuta Arihara', null, null, '2026-12-18T12:30:00Z', 1, null, null),
  (53, 1, 53, 3, 'Ryan Searle', 'Tom Sykes', null, null, '2026-12-15T12:30:00Z', 4, 3, 2),
  (54, 1, 54, 3, 'Mickey Mansell', 'Cam Crabtree', null, null, '2026-12-18T19:00:00Z', 1, null, null),
  (55, 1, 55, 3, 'Luke Woodhouse', 'Ben Robb', null, null, '2026-12-19T19:00:00Z', 4, null, null),
  (56, 1, 56, 3, 'Richard Veenstra', 'Man Lok Leung', null, null, '2026-12-19T12:30:00Z', 1, null, null),
  (57, 1, 57, 3, 'Michael van Gerwen', 'Jose Marques', null, null, '2026-12-18T19:00:00Z', 3, null, null),
  (58, 1, 58, 3, 'Keane Barry', 'Fallon Sherrock', null, null, '2026-12-18T19:00:00Z', 2, null, null),
  (59, 1, 59, 3, 'Ryan Joyce', 'Leon Weber', null, null, '2026-12-18T12:30:00Z', 2, null, null),
  (60, 1, 60, 3, 'Mike De Decker', 'Nitin Kumar', null, null, '2026-12-19T19:00:00Z', 1, null, null),
  (61, 1, 61, 3, 'Wessel Nijman', 'Jamai van den Herik', null, null, '2026-12-12T12:30:00Z', 4, 3, 2),
  (62, 1, 62, 3, 'Max Hopp', 'Greg Ritchie', null, null, '2026-12-11T19:00:00Z', 2, 3, 2),
  (63, 1, 63, 3, 'Damon Heta', 'Anton Ostlund', null, null, '2026-12-15T19:00:00Z', 4, 3, 2),
  (64, 1, 64, 3, 'Dave Chisnall', 'Lisa Ashton', null, null, '2026-12-19T12:30:00Z', 2, null, null),
  (65, 2, 1, 3, null, null, 1, 2, null, null, null, null),
  (66, 2, 2, 3, null, null, 3, 4, null, null, null, null),
  (67, 2, 3, 3, null, null, 5, 6, null, null, null, null),
  (68, 2, 4, 3, null, null, 7, 8, null, null, null, null),
  (69, 2, 5, 3, null, null, 9, 10, null, null, null, null),
  (70, 2, 6, 3, null, null, 11, 12, null, null, null, null),
  (71, 2, 7, 3, null, null, 13, 14, null, null, null, null),
  (72, 2, 8, 3, null, null, 15, 16, null, null, null, null),
  (73, 2, 9, 3, null, null, 17, 18, null, null, null, null),
  (74, 2, 10, 3, null, null, 19, 20, null, null, null, null),
  (75, 2, 11, 3, null, null, 21, 22, null, null, null, null),
  (76, 2, 12, 3, null, null, 23, 24, null, null, null, null),
  (77, 2, 13, 3, null, null, 25, 26, null, null, null, null),
  (78, 2, 14, 3, null, null, 27, 28, null, null, null, null),
  (79, 2, 15, 3, null, null, 29, 30, null, null, null, null),
  (80, 2, 16, 3, null, null, 31, 32, null, null, null, null),
  (81, 2, 17, 3, null, null, 33, 34, null, null, null, null),
  (82, 2, 18, 3, null, null, 35, 36, null, null, null, null),
  (83, 2, 19, 3, null, null, 37, 38, null, null, null, null),
  (84, 2, 20, 3, null, null, 39, 40, null, null, null, null),
  (85, 2, 21, 3, null, null, 41, 42, null, null, null, null),
  (86, 2, 22, 3, null, null, 43, 44, null, null, null, null),
  (87, 2, 23, 3, null, null, 45, 46, null, null, null, null),
  (88, 2, 24, 3, null, null, 47, 48, null, null, null, null),
  (89, 2, 25, 3, null, null, 49, 50, null, null, null, null),
  (90, 2, 26, 3, null, null, 51, 52, null, null, null, null),
  (91, 2, 27, 3, null, null, 53, 54, null, null, null, null),
  (92, 2, 28, 3, null, null, 55, 56, null, null, null, null),
  (93, 2, 29, 3, null, null, 57, 58, null, null, null, null),
  (94, 2, 30, 3, null, null, 59, 60, null, null, null, null),
  (95, 2, 31, 3, null, null, 61, 62, null, null, null, null),
  (96, 2, 32, 3, null, null, 63, 64, null, null, null, null),
  (97, 3, 1, 4, null, null, 65, 66, null, null, null, null),
  (98, 3, 2, 4, null, null, 67, 68, null, null, null, null),
  (99, 3, 3, 4, null, null, 69, 70, null, null, null, null),
  (100, 3, 4, 4, null, null, 71, 72, null, null, null, null),
  (101, 3, 5, 4, null, null, 73, 74, null, null, null, null),
  (102, 3, 6, 4, null, null, 75, 76, null, null, null, null),
  (103, 3, 7, 4, null, null, 77, 78, null, null, null, null),
  (104, 3, 8, 4, null, null, 79, 80, null, null, null, null),
  (105, 3, 9, 4, null, null, 81, 82, null, null, null, null),
  (106, 3, 10, 4, null, null, 83, 84, null, null, null, null),
  (107, 3, 11, 4, null, null, 85, 86, null, null, null, null),
  (108, 3, 12, 4, null, null, 87, 88, null, null, null, null),
  (109, 3, 13, 4, null, null, 89, 90, null, null, null, null),
  (110, 3, 14, 4, null, null, 91, 92, null, null, null, null),
  (111, 3, 15, 4, null, null, 93, 94, null, null, null, null),
  (112, 3, 16, 4, null, null, 95, 96, null, null, null, null),
  (113, 4, 1, 4, null, null, 97, 98, null, null, null, null),
  (114, 4, 2, 4, null, null, 99, 100, null, null, null, null),
  (115, 4, 3, 4, null, null, 101, 102, null, null, null, null),
  (116, 4, 4, 4, null, null, 103, 104, null, null, null, null),
  (117, 4, 5, 4, null, null, 105, 106, null, null, null, null),
  (118, 4, 6, 4, null, null, 107, 108, null, null, null, null),
  (119, 4, 7, 4, null, null, 109, 110, null, null, null, null),
  (120, 4, 8, 4, null, null, 111, 112, null, null, null, null),
  (121, 5, 1, 5, null, null, 113, 114, null, null, null, null),
  (122, 5, 2, 5, null, null, 115, 116, null, null, null, null),
  (123, 5, 3, 5, null, null, 117, 118, null, null, null, null),
  (124, 5, 4, 5, null, null, 119, 120, null, null, null, null),
  (125, 6, 1, 6, null, null, 121, 122, '2027-01-02T19:30:00Z', 1, null, null),
  (126, 6, 2, 6, null, null, 123, 124, '2027-01-02T19:30:00Z', 2, null, null),
  (127, 7, 1, 7, null, null, 125, 126, '2027-01-03T20:00:00Z', 1, null, null);

commit;
