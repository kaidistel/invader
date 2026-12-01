create view public.park_challenge_coin_balance with (security_invoker=true) as
select auth.uid() as user_id, 1000::bigint as starting_coins,
 count(*) filter(where status='correct') as correct_count,
 100::bigint * count(*) filter(where status='correct') as earned_coins,
 1000::bigint + 100::bigint * count(*) filter(where status='correct') as balance,
 count(*) filter(where status='incorrect') as incorrect_count,
 count(*) filter(where status='pending') as pending_count
from public.park_challenge_results
where user_id=auth.uid()
having auth.uid() is not null;
revoke all on public.park_challenge_coin_balance from public,anon,authenticated;
grant select on public.park_challenge_coin_balance to authenticated;
create view public.park_challenge_coin_history with (security_invoker=true) as
select id,user_id,names,label,target_at,100::integer as earned_coins
from public.park_challenge_results where user_id=auth.uid() and status='correct';
revoke all on public.park_challenge_coin_history from public,anon,authenticated;
grant select on public.park_challenge_coin_history to authenticated;
