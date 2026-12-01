create function public.bet_cdf(x double precision,mu double precision,sigma double precision) returns double precision language sql immutable strict security invoker set search_path='' as $$select 1.0/(1.0+exp(greatest(-30.0,least(30.0,(mu-x)/greatest(sigma,1.0)))))$$;
create view public.bet_live_offers with (security_invoker=true) as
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
 when 'band' then array[public.bet_cdf(20.5,mu,sigma),public.bet_cdf(40.5,mu,sigma)-public.bet_cdf(20.5,mu,sigma),public.bet_cdf(60.5,mu,sigma)-public.bet_cdf(40.5,mu,sigma),1-public.bet_cdf(60.5,mu,sigma)]
 when 'trend' then array[public.bet_cdf(line-2.5,mu,sigma),public.bet_cdf(line+2.5,mu,sigma)-public.bet_cdf(line-2.5,mu,sigma),1-public.bet_cdf(line+2.5,mu,sigma)]
 when 'duel' then array[1-public.bet_cdf(2.5,mu,sigma),public.bet_cdf(2.5,mu,sigma)-public.bet_cdf(-2.5,mu,sigma),public.bet_cdf(-2.5,mu,sigma)]
 when 'handicap' then array[1-public.bet_cdf(line-0.5,mu,sigma),public.bet_cdf(line-0.5,mu,sigma)]
 else array[1-public.bet_cdf(line+0.5,mu,sigma),public.bet_cdf(line+0.5,mu,sigma)] end as probabilities,
 case kind when 'band' then array['low','mid','high','extreme'] when 'trend' then array['down','same','up'] when 'duel' then array['a','tie','b'] when 'handicap' then array['yes','no'] else array['over','under'] end as keys,
 case kind when 'band' then array['0–20 Min.','21–40 Min.','41–60 Min.','61+ Min.'] when 'trend' then array['Niedriger','Gleich','Höher'] when 'duel' then array[names[1],'Gleichstand',names[2]] when 'handicap' then array['Ja','Nein'] else array['Über '||line||' Min.','Bis '||line||' Min.'] end as labels
 from raw_markets m
)
select concat(park,':',kind,':',array_to_string(ride_ids,'-'),':',line,':',extract(epoch from date_trunc('hour',now())+interval '1 hour')::bigint) as market_id,
 park,kind,ride_ids,names,context,line,date_trunc('hour',now())+interval '1 hour' as target_at,date_trunc('hour',now())+interval '50 minutes' as closes_at,ready and now()<date_trunc('hour',now())+interval '50 minutes' as available,
 (select jsonb_agg(jsonb_build_object('key',keys[i],'label',labels[i],'quote',greatest(1.01,round((sum_p/(greatest(0.025,probabilities[i])*1.05))::numeric,2))) order by i) from generate_subscripts(keys,1)i cross join lateral(select sum(greatest(0.025,x)) as sum_p from unnest(probabilities)x)p) as options
 from probs;
revoke all on public.bet_live_offers from anon,authenticated;grant select on public.bet_live_offers to authenticated;
revoke execute on function public.bet_cdf(double precision,double precision,double precision) from public;grant execute on function public.bet_cdf(double precision,double precision,double precision) to authenticated,service_role;
revoke insert on public.bet_live_entries from authenticated;
