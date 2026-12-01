create table public.bet_live_baselines(
 park text not null, ride_id integer not null, ride_name text not null, mean_wait numeric not null, mean_peak numeric not null, primary key(park,ride_id)
);
insert into public.bet_live_baselines values
('phantasialand',6805,'Taron',35,53),('phantasialand',8236,'F.L.Y.',31,49),('phantasialand',6825,'Black Mamba',20,33),('phantasialand',6814,'Chiapas',18,27),('phantasialand',6807,'Mystery Castle',12,19),('phantasialand',6812,'Talocan',11,17),('phantasialand',6806,'Raik',18,33),('phantasialand',6819,'Maus au Chocolat',18,28),('phantasialand',11815,'Colorado Adventure',20,33),('phantasialand',6808,'River Quest',27,41),('phantasialand',5820,'Crazy Bats',24,35),
('europa-park',13349,'Voltron Nevera',31,45),('europa-park',5604,'Silver Star',22,36),('europa-park',5603,'blue fire',21,33),('europa-park',5602,'WODAN',27,40),('europa-park',5618,'ARTHUR',28,42),('europa-park',5737,'Eurosat CanCan Coaster',26,39),('europa-park',5630,'Voletarium',19,45),
('movie-park-germany',10984,'Star Trek',19,40),('movie-park-germany',11000,'Van Helsing’s Factory',27,43),('movie-park-germany',10987,'The Bandit',22,37),('movie-park-germany',10993,'Movie Park Studio Tour',20,32),('movie-park-germany',10985,'Excalibur',15,25),('movie-park-germany',10981,'Area 51',13,28),
('walibi-holland',7349,'Untamed',17,32),('walibi-holland',6086,'Goliath',14,29),('walibi-holland',6092,'Lost Gravity',19,36),('walibi-holland',14510,'YOY Thrill',27,45),('walibi-holland',6087,'Condor',15,39),('walibi-holland',6091,'Xpress: Platform 13',11,34);
alter table public.bet_live_baselines enable row level security;
revoke all on public.bet_live_baselines from anon,authenticated;
grant select on public.bet_live_baselines to authenticated;
create policy bet_baseline_read on public.bet_live_baselines for select to authenticated using(true);
create table public.bet_live_entries(
 id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,park text not null,market_type text not null check(market_type in ('comparison','threshold','band','change')),ride_ids integer[] not null, prediction text not null, target_at timestamptz not null, line_minutes integer, created_at timestamptz not null default now(), unique(user_id,park,market_type,ride_ids,target_at)
);
alter table public.bet_live_entries enable row level security;
revoke all on public.bet_live_entries from anon,authenticated;
grant select,insert on public.bet_live_entries to authenticated;
create policy bet_live_entry_select on public.bet_live_entries for select to authenticated using(user_id=(select auth.uid()));
create policy bet_live_entry_insert on public.bet_live_entries for insert to authenticated with check(user_id=(select auth.uid()));
create view public.bet_live_ride_context with (security_invoker=true) as
select b.*,s.observed_at,s.is_open,s.wait_minutes,coalesce(s.observed_at between now()-interval '10 minutes' and now()+interval '1 minute',false) as fresh
from public.bet_live_baselines b left join lateral(select a.observed_at,a.is_open,a.wait_minutes from public.forecast_samples a where a.park=b.park and a.ride_id=b.ride_id and a.observed_at<=now()+interval '1 minute' order by a.observed_at desc limit 1)s on true;
revoke all on public.bet_live_ride_context from anon,authenticated;
grant select on public.bet_live_ride_context to authenticated;
