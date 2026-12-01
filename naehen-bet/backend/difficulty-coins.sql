alter table public.park_challenge_answers add column model_probability numeric check(model_probability between 0 and 100), add column achievement_coins integer not null default 100 check(achievement_coins in (100,150,250,400));
create function public.park_challenge_difficulty_coins(p numeric) returns integer language sql immutable strict security invoker set search_path='' as $$
 select case when p=0 then 400 when round(100/nullif(p,0),2)>=5 then 400 when round(100/nullif(p,0),2)>=3 then 250 when round(100/nullif(p,0),2)>=2 then 150 else 100 end
$$;
revoke all on function public.park_challenge_difficulty_coins(numeric) from public,anon;
grant execute on function public.park_challenge_difficulty_coins(numeric) to authenticated,service_role;
create or replace function public.park_challenge_validate() returns trigger language plpgsql security invoker set search_path='' as $$
declare q record; o jsonb;
begin
 select * into q from public.park_challenge_questions where market_id=new.market_id and available;
 if not found or clock_timestamp()>=q.closes_at then raise exception 'Question unavailable';end if;
 select value into o from jsonb_array_elements(q.options) where value->>'key'=new.choice;
 if not found then raise exception 'Invalid answer';end if;
 new.user_id:=auth.uid();new.created_at:=now();new.park:=q.park;new.kind:=q.kind;new.ride_ids:=q.ride_ids;new.names:=q.names;new.line:=q.line;new.label:=o->>'label';new.target_at:=q.target_at;new.model_probability:=(o->>'probability')::numeric;new.achievement_coins:=public.park_challenge_difficulty_coins(new.model_probability);return new;
end $$;

create or replace view public.park_challenge_results with (security_invoker=true) as
with a as (select e.*,x.vals,x.good,x.spread from public.park_challenge_answers e cross join lateral(
 select array_agg(s.wait_minutes order by r.pos) vals,coalesce(bool_and(coalesce(s.is_open and s.wait_minutes is not null,false)),false) good,max(s.observed_at)-min(s.observed_at) spread from unnest(e.ride_ids) with ordinality r(id,pos) left join lateral(select wait_minutes,is_open,observed_at from public.forecast_samples s where s.park=e.park and s.ride_id=r.id and s.observed_at>=e.target_at and s.observed_at<e.target_at+interval '10 minutes' order by s.observed_at limit 1)s on true
)x), outcomes as (select a.*,case when now()<target_at+interval '10 minutes' or not good or spread>interval '5 minutes' then null else case kind
 when 'threshold' then case when vals[1]>line then 'over' else 'under' end
 when 'band' then case when vals[1]<=20 then 'low' when vals[1]<=40 then 'mid' when vals[1]<=60 then 'high' else 'extreme' end
 when 'trend' then case when vals[1]<line then 'down' when vals[1]>line then 'up' else 'same' end
 when 'duel' then case when vals[1]>vals[2] then 'a' when vals[1]<vals[2] then 'b' else 'tie' end
 when 'handicap' then case when vals[1]-vals[2]>=line then 'yes' else 'no' end
 when 'average' then case when (select avg(v) from unnest(vals)v)>line then 'over' else 'under' end
 when 'maximum' then case when (select max(v) from unnest(vals)v)>line then 'over' else 'under' end
 end end as outcome from a)
select id,user_id,market_id,choice,park,kind,ride_ids,names,line,label,target_at,created_at,case when now()>=target_at+interval '10 minutes' then vals else null end as observed_waits, outcome,case when now()<target_at+interval '10 minutes' then 'pending' when outcome is null then 'unavailable' when outcome=choice then 'correct' else 'incorrect' end as status,model_probability,achievement_coins from outcomes;

create or replace view public.park_challenge_coin_balance with (security_invoker=true) as
select auth.uid() as user_id,1000::bigint as starting_coins,count(*) filter(where status='correct') as correct_count,
coalesce(sum(achievement_coins) filter(where status='correct'),0)::bigint as earned_coins,
1000::bigint+coalesce(sum(achievement_coins) filter(where status='correct'),0)::bigint as balance,
count(*) filter(where status='incorrect') as incorrect_count,count(*) filter(where status='pending') as pending_count
from public.park_challenge_results where user_id=auth.uid() having auth.uid() is not null;
create or replace view public.park_challenge_coin_history with (security_invoker=true) as
select id,user_id,names,label,target_at,achievement_coins as earned_coins,model_probability from public.park_challenge_results where user_id=auth.uid() and status='correct';
revoke all on public.park_challenge_coin_balance,public.park_challenge_coin_history,public.park_challenge_results from public,anon;
grant select on public.park_challenge_coin_balance,public.park_challenge_coin_history,public.park_challenge_results to authenticated;
