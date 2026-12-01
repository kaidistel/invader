revoke execute on function public.bet_live_wallet(),public.bet_live_place(uuid,integer,jsonb),public.bet_live_settle() from anon;
revoke execute on function bet_private.wallet(),bet_private.place(uuid,integer,jsonb),bet_private.settle() from anon;
revoke usage on schema bet_private from anon;