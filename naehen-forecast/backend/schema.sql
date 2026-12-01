create table public.forecast_samples (
 park text not null, ride_id integer not null, ride_name text not null, observed_at timestamptz not null, wait_minutes integer check(wait_minutes between 0 and 1000), is_open boolean not null,
 primary key(park,ride_id,observed_at));
create table public.forecast_refresh(park text primary key, fetched_at timestamptz not null);
create table public.forecast_entries(
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, park text not null, ride_id integer not null, ride_name text not null default '', target_at timestamptz not null, predicted_minutes integer not null check(predicted_minutes between 0 and 300), created_at timestamptz not null default now(), unique(user_id,park,ride_id,target_at));
alter table public.forecast_samples enable row level security;
alter table public.forecast_refresh enable row level security;
alter table public.forecast_entries enable row level security;
revoke all on public.forecast_samples,public.forecast_refresh,public.forecast_entries from anon,authenticated;
grant select on public.forecast_samples,public.forecast_refresh to authenticated;
grant select,insert on public.forecast_entries to authenticated;
grant all on public.forecast_samples,public.forecast_refresh,public.forecast_entries to service_role;
create policy forecast_samples_read on public.forecast_samples for select to authenticated using(true);
create policy forecast_refresh_read on public.forecast_refresh for select to authenticated using(true);
create policy forecast_entries_read on public.forecast_entries for select to authenticated using(user_id=(select auth.uid()));
create policy forecast_entries_insert on public.forecast_entries for insert to authenticated with check(user_id=(select auth.uid()));
create function public.forecast_validate() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 new.created_at=now();
 if new.target_at<>date_trunc('hour',now())+interval '1 hour' or new.target_at<now()+interval '10 minutes' then raise exception 'Prediction window closed'; end if;
 select s.ride_name into new.ride_name from public.forecast_samples s where s.park=new.park and s.ride_id=new.ride_id and s.observed_at between now()-interval '10 minutes' and now()+interval '1 minute' and s.is_open and s.wait_minutes is not null order by s.observed_at desc limit 1;
 if not found then raise exception 'No fresh open ride';end if;
 return new;
end $$;
create trigger forecast_entry_guard before insert on public.forecast_entries for each row execute function public.forecast_validate();
create index forecast_entries_user on public.forecast_entries(user_id,created_at desc);
create view public.forecast_results with (security_invoker=true) as select e.*,s.wait_minutes as actual_minutes,case when now()<e.target_at+interval '10 minutes' then 'pending' when s.is_open and s.wait_minutes is not null then 'scored' else 'unavailable' end as result_status,case when now()>=e.target_at+interval '10 minutes' and s.is_open and s.wait_minutes is not null then greatest(0,100-abs(e.predicted_minutes-s.wait_minutes)*2) else null end as accuracy_points from public.forecast_entries e left join lateral(select a.wait_minutes,a.is_open from public.forecast_samples a where a.park=e.park and a.ride_id=e.ride_id and a.observed_at>=e.target_at and a.observed_at<e.target_at+interval '10 minutes' order by a.observed_at limit 1)s on true;
revoke all on public.forecast_results from anon,authenticated;grant select on public.forecast_results to authenticated;