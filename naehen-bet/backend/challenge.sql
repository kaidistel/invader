create function public.park_challenge_cdf(x double precision,mu double precision,sigma double precision) returns double precision language sql immutable strict security invoker set search_path='' as $$select 1.0/(1.0+exp(greatest(-30.0,least(30.0,(mu-x)/greatest(sigma,1.0)))))$$;
revoke all on function public.park_challenge_cdf(double precision,double precision,double precision) from public,anon;
grant execute on function public.park_challenge_cdf(double precision,double precision,double precision) to authenticated,service_role;
create view public.park_challenge_questions with (security_invoker=true) as
with ctx as (
 select c.*,case when fresh and is_open and wait_minutes is not null then (0.65*wait_minutes+0.35*mean_wait)::double precision else mean_wait::double precision end as mu,
 greatest(7.0,mean_wait*0.35)::double precision as sigma,
 coalesce(fresh and is_open and wait_minutes is not null,false) as ready,
 jsonb_build_object('id',ride_id,'name',ride_name,'wait',case when fresh then wait_minutes else null end,'open',case when fresh then is_open else null end,'at',observed_at,'fresh',fresh,'mean',mean_wait) as detail,
 row_number() over(partition by park order by mean_wait desc,ride_id) as rank
 from public.bet_live_ride_context c
), single_lines as (
 select c.*,v.kind,v.line from ctx c cross join lateral(values
 ('threshold',greatest(10,round(c.mean_wait/5)::integer*5)),
 ('threshold',greatest(15,round(c.mean_peak/5)::integer*5)),
 ('band',0),('trend',coalesce(case when c.ready then c.wait_minutes end,round(c.mean_wait)::integer)))v(kind,line)
), raw_markets as (
 select distinct park,kind,array[ride_id] as ride_ids,array[ride_name] as names,jsonb_build_array(detail) as context,line,mu,sigma,ready
 from single_lines
 union all
 select a.park,v.kind,array[a.ride_id,b.ride_id],array[a.ride_name,b.ride_name],jsonb_build_array(a.detail,b.detail),v.line,a.mu-b.mu,sqrt(a.sigma*a.sigma+b.sigma*b.sigma),a.ready and b.ready
 from ctx a join ctx b on a.park=b.park and a.rank<b.rank and a.rank<=4 and b.rank<=4
 cross join lateral(values ('duel',0),('handicap',15))v(kind,line)
 union all
 select park,'average',array_agg(ride_id order by rank),array_agg(ride_name order by rank),jsonb_agg(detail order by rank),greatest(10,round(avg(mean_wait)/5)::integer*5),avg(mu),greatest(6,avg(sigma)*0.75),bool_and(ready)
 from ctx where rank<=3 group by park
 union all
 select park,'maximum',array_agg(ride_id order by rank),array_agg(ride_name order by rank),jsonb_agg(detail order by rank),60,max(mu),greatest(8,avg(sigma)),bool_and(ready)
 from ctx where rank<=3 group by park
), probs as (
 select m.*,case kind
 when 'band' then array[public.park_challenge_cdf(20.5,mu,sigma),public.park_challenge_cdf(40.5,mu,sigma)-public.park_challenge_cdf(20.5,mu,sigma),public.park_challenge_cdf(60.5,mu,sigma)-public.park_challenge_cdf(40.5,mu,sigma),1-public.park_challenge_cdf(60.5,mu,sigma)]
 when 'trend' then array[public.park_challenge_cdf(line-0.5,mu,sigma),public.park_challenge_cdf(line+0.5,mu,sigma)-public.park_challenge_cdf(line-0.5,mu,sigma),1-public.park_challenge_cdf(line+0.5,mu,sigma)]
 when 'duel' then array[1-public.park_challenge_cdf(0.5,mu,sigma),public.park_challenge_cdf(0.5,mu,sigma)-public.park_challenge_cdf(-0.5,mu,sigma),public.park_challenge_cdf(-0.5,mu,sigma)]
 when 'handicap' then array[1-public.park_challenge_cdf(line-0.5,mu,sigma),public.park_challenge_cdf(line-0.5,mu,sigma)]
 else array[1-public.park_challenge_cdf(line+0.5,mu,sigma),public.park_challenge_cdf(line+0.5,mu,sigma)] end as probabilities,
 case kind when 'band' then array['low','mid','high','extreme'] when 'trend' then array['down','same','up'] when 'duel' then array['a','tie','b'] when 'handicap' then array['yes','no'] else array['over','under'] end as keys,
 case kind when 'band' then array['0–20 Min.','21–40 Min.','41–60 Min.','61+ Min.'] when 'trend' then array['Niedriger','Gleich','Höher'] when 'duel' then array[names[1],'Gleichstand',names[2]] when 'handicap' then array['Ja','Nein'] else array['Über '||line||' Min.','Bis '||line||' Min.'] end as labels
 from raw_markets m
)
select concat(park,':',kind,':',array_to_string(ride_ids,'-'),':',line,':',extract(epoch from date_trunc('hour',now())+interval '1 hour')::bigint) as market_id,
 park,kind,ride_ids,names,context,line,date_trunc('hour',now())+interval '1 hour' as target_at,date_trunc('hour',now())+interval '50 minutes' as closes_at,ready and now()<date_trunc('hour',now())+interval '50 minutes' as available,
 (select jsonb_agg(jsonb_build_object('key',keys[i],'label',labels[i],'probability',round((100*probabilities[i])::numeric,1)) order by i) from generate_subscripts(keys,1)i) as options
 from probs;

revoke all on public.park_challenge_questions from anon,authenticated;
grant select on public.park_challenge_questions to authenticated;
create table public.park_challenge_answers(
 id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,market_id text not null,choice text not null,park text not null,kind text not null,ride_ids integer[] not null,names text[] not null,line integer not null,label text not null,target_at timestamptz not null,created_at timestamptz not null default now(),unique(user_id,market_id));
alter table public.park_challenge_answers enable row level security;
revoke all on public.park_challenge_answers from anon,authenticated;
grant select on public.park_challenge_answers to authenticated;
grant insert(market_id,choice) on public.park_challenge_answers to authenticated;
create policy challenge_answers_read on public.park_challenge_answers for select to authenticated using(user_id=(select auth.uid()));
create policy challenge_answers_insert on public.park_challenge_answers for insert to authenticated with check(user_id=(select auth.uid()));
create function public.park_challenge_validate() returns trigger language plpgsql security invoker set search_path='' as $$
declare q record; o jsonb;
begin
 select * into q from public.park_challenge_questions where market_id=new.market_id and available;
 if not found or clock_timestamp()>=q.closes_at then raise exception 'Question unavailable';end if;
 select value into o from jsonb_array_elements(q.options) where value->>'key'=new.choice;
 if not found then raise exception 'Invalid answer';end if;
 new.user_id:=auth.uid();new.created_at:=now();new.park:=q.park;new.kind:=q.kind;new.ride_ids:=q.ride_ids;new.names:=q.names;new.line:=q.line;new.label:=o->>'label';new.target_at:=q.target_at;return new;
end $$;
create trigger validate_challenge_answer before insert on public.park_challenge_answers for each row execute function public.park_challenge_validate();
create unique index challenge_one_trend on public.park_challenge_answers(user_id,park,ride_ids,target_at) where kind='trend';
create view public.park_challenge_results with (security_invoker=true) as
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
select id,user_id,market_id,choice,park,kind,ride_ids,names,line,label,target_at,created_at,case when now()>=target_at+interval '10 minutes' then vals else null end as observed_waits, outcome,case when now()<target_at+interval '10 minutes' then 'pending' when outcome is null then 'unavailable' when outcome=choice then 'correct' else 'incorrect' end as status from outcomes;
revoke all on public.park_challenge_results from anon,authenticated;grant select on public.park_challenge_results to authenticated;
