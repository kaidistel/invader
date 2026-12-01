create or replace function public.forecast_validate() returns trigger language plpgsql security invoker set search_path='' as $$
declare latest record;
begin
 new.created_at=now();
 if new.target_at<>date_trunc('hour',now())+interval '1 hour' or new.target_at<now()+interval '10 minutes' then raise exception 'Prediction window closed'; end if;
 select s.ride_name,s.is_open,s.wait_minutes,s.observed_at into latest from public.forecast_samples s where s.park=new.park and s.ride_id=new.ride_id and s.observed_at<=now()+interval '1 minute' order by s.observed_at desc limit 1;
 if not found or latest.observed_at<now()-interval '10 minutes' or not latest.is_open or latest.wait_minutes is null then raise exception 'No fresh open ride';end if;
 new.ride_name=latest.ride_name;
 return new;
end $$;