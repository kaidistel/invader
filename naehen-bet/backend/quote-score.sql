alter table public.park_challenge_answers drop constraint park_challenge_answers_achievement_coins_check, add constraint park_challenge_answers_achievement_coins_check check (achievement_coins between 100 and 400);
-- Continuous, bounded achievement score; no stake, debit, or redeemable currency.
create function public.park_challenge_quote_points(p numeric) returns integer language sql immutable strict security invoker set search_path='' as $$
 select case when p<=0 then 400 else round(400-300/greatest(1,round(100/p,2)))::integer end
$$;
revoke all on function public.park_challenge_quote_points(numeric) from public,anon;
grant execute on function public.park_challenge_quote_points(numeric) to authenticated,service_role;
create or replace function public.park_challenge_validate() returns trigger language plpgsql security invoker set search_path='' as $$
declare q record; o jsonb;
begin
 select * into q from public.park_challenge_questions where market_id=new.market_id and available;
 if not found or clock_timestamp()>=q.closes_at then raise exception 'Question unavailable';end if;
 select value into o from jsonb_array_elements(q.options) where value->>'key'=new.choice;
 if not found then raise exception 'Invalid answer';end if;
 new.user_id:=auth.uid();new.created_at:=now();new.park:=q.park;new.kind:=q.kind;new.ride_ids:=q.ride_ids;new.names:=q.names;new.line:=q.line;new.label:=o->>'label';new.target_at:=q.target_at;new.model_probability:=(o->>'probability')::numeric;new.achievement_coins:=public.park_challenge_quote_points(new.model_probability);return new;
end $$;

