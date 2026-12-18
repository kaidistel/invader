begin;
alter table public.darts27_players add column identity_label text
  check (identity_label is null or char_length(identity_label) between 2 and 24);

-- Match the existing NÄHEN accounts, not the changeable tournament nicknames.
-- Only the explicitly chosen labels enter the Tippspiel.
update public.darts27_players as d
set identity_label = assigned.label
from public.profiles as p
join (values ('Ben', 'Ben'), ('Nähmaschinenführer Kai2', 'Knasti'), ('SchwanzusLongus', 'Kai'))
  as assigned(username, label) on assigned.username = p.username
where p.id = d.user_id;

create or replace view public.darts27_standings with (security_invoker = true) as
select p.user_id, p.nickname, coalesce(sum(case
  when t.home_score=m.home_score and t.away_score=m.away_score then 3
  when (t.home_score>t.away_score)=(m.home_score>m.away_score) then 1
  else 0 end),0)::integer as points,
  count(*) filter (where t.home_score=m.home_score and t.away_score=m.away_score)::integer as exact,
  p.identity_label
from public.darts27_players p
left join (public.darts27_tips t join public.darts27_matches m on m.id=t.match_id and m.home_score is not null and m.starts_at <= now())
  on t.user_id=p.user_id
group by p.user_id,p.nickname;
commit;
