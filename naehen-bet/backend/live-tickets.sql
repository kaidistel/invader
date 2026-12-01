create schema if not exists bet_private;
revoke all on schema bet_private from public;
grant usage on schema bet_private to authenticated;
create table public.bet_live_tickets(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,request_id uuid not null,stake integer not null check(stake between 1 and 1000),legs jsonb not null,potential_return numeric(14,2) not null,actual_return numeric(14,2),status text not null default 'open' check(status in ('open','won','lost','void')),target_at timestamptz not null,created_at timestamptz not null default now(),settled_at timestamptz,unique(user_id,request_id)
);
alter table public.bet_live_tickets enable row level security;
revoke all on public.bet_live_tickets from anon,authenticated;
grant select on public.bet_live_tickets to authenticated;
create policy bet_live_ticket_select on public.bet_live_tickets for select to authenticated using(user_id=(select auth.uid()));
create index bet_live_ticket_user_idx on public.bet_live_tickets(user_id,created_at desc);
create function bet_private.wallet() returns numeric language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); b numeric;
begin if u is null then raise exception 'Login required';end if;
insert into public.bet_wallets(user_id) values(u) on conflict do nothing;
select balance into b from public.bet_wallets where user_id=u;return b;end$$;
create function bet_private.place(p_request uuid,p_stake integer,p_picks jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); b numeric; item jsonb; o record; q jsonb; total numeric:=1; legs jsonb:='[]'; used integer[]:='{}'; target timestamptz; ticket uuid;
begin
 if u is null then raise exception 'Login required';end if;
 if p_request is null or p_stake is null or p_stake<1 or p_stake>1000 or jsonb_typeof(p_picks) is distinct from 'array' or jsonb_array_length(p_picks) not between 1 and 6 then raise exception 'Invalid slip';end if;
 insert into public.bet_wallets(user_id) values(u) on conflict do nothing;
 select balance into b from public.bet_wallets where user_id=u for update;
 select id into ticket from public.bet_live_tickets where user_id=u and request_id=p_request;
 if found then return ticket;end if;
 if b<p_stake then raise exception 'Insufficient virtual coins';end if;
 for item in select value from jsonb_array_elements(p_picks) loop
  select * into o from public.bet_live_offers where market_id=item->>'market_id' and available;
  if not found or clock_timestamp()>=o.closes_at then raise exception 'Market closed or unavailable';end if;
  if used&&o.ride_ids then raise exception 'Overlapping rides';end if;used:=used||o.ride_ids;
  if target is not null and target<>o.target_at then raise exception 'Different target times';end if;target:=o.target_at;
  select value into q from jsonb_array_elements(o.options) where value->>'key'=item->>'key';
  if not found or (q->>'quote')::numeric is distinct from (item->>'quote')::numeric then raise exception 'Quote changed';end if;
  total:=total*(q->>'quote')::numeric;
  legs:=legs||jsonb_build_array(jsonb_build_object('market_id',o.market_id,'park',o.park,'kind',o.kind,'ride_ids',o.ride_ids,'names',o.names,'line',o.line,'key',q->>'key','label',q->>'label','quote',(q->>'quote')::numeric));
 end loop;
 if p_stake*total>1000000000 then raise exception 'Virtual return exceeds limit';end if;
 update public.bet_wallets set balance=balance-p_stake where user_id=u;
 insert into public.bet_live_tickets(user_id,request_id,stake,legs,potential_return,target_at) values(u,p_request,p_stake,legs,round(p_stake*total,2),target) returning id into ticket;
 return ticket;
end$$;
create function bet_private.settle() returns integer language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); t record;l jsonb;r record; rid integer; vals integer[]; times timestamptz[]; k text; line integer; outcome text; failed boolean; factor numeric; valid_count integer; output jsonb; n integer:=0; paid numeric; a numeric;
begin
 if u is null then raise exception 'Login required';end if;
 perform 1 from public.bet_wallets where user_id=u for update;
 for t in select * from public.bet_live_tickets where user_id=u and status='open' and now()>=target_at+interval '10 minutes' for update loop
  failed:=false;factor:=1;valid_count:=0;output:='[]';
  for l in select value from jsonb_array_elements(t.legs) loop
   vals:='{}';times:='{}';outcome:=null;
   for rid in select value::integer from jsonb_array_elements_text(l->'ride_ids') loop
    select s.is_open,s.wait_minutes,s.observed_at into r from public.forecast_samples s where s.park=l->>'park' and s.ride_id=rid and s.observed_at>=t.target_at and s.observed_at<t.target_at+interval '10 minutes' order by s.observed_at limit 1;
    if not found or not r.is_open or r.wait_minutes is null then vals:=null;exit;end if;
    vals:=array_append(vals,r.wait_minutes);times:=array_append(times,r.observed_at);
   end loop;
   if vals is not null and (select max(x)-min(x) from unnest(times)x)<=interval '5 minutes' then
    k:=l->>'kind';line:=(l->>'line')::integer;
    case k
     when 'threshold' then outcome:=case when vals[1]>line then 'over' else 'under' end;
     when 'band' then outcome:=case when vals[1]<=20 then 'low' when vals[1]<=40 then 'mid' when vals[1]<=60 then 'high' else 'extreme' end;
     when 'trend' then outcome:=case when vals[1]<line then 'down' when vals[1]>line then 'up' else 'same' end;
     when 'duel' then outcome:=case when vals[1]>vals[2] then 'a' when vals[1]<vals[2] then 'b' else 'tie' end;
     when 'handicap' then outcome:=case when vals[1]-vals[2]>=line then 'yes' else 'no' end;
     when 'average' then select avg(x) into a from unnest(vals)x;outcome:=case when a>line then 'over' else 'under' end;
     when 'maximum' then select max(x) into a from unnest(vals)x;outcome:=case when a>line then 'over' else 'under' end;
     else outcome:=null;
    end case;
   end if;
   if outcome is not null then valid_count:=valid_count+1;if outcome<>l->>'key' then failed:=true;else factor:=factor*(l->>'quote')::numeric;end if;end if;
   output:=output||jsonb_build_array(l||jsonb_build_object('result',coalesce(outcome,'void'),'observed_waits',vals));
  end loop;
  paid:=case when failed then 0 else round(t.stake*factor,2) end;
  update public.bet_live_tickets set legs=output,status=case when failed then 'lost' when valid_count=0 then 'void' else 'won' end,actual_return=paid,settled_at=now() where id=t.id;
  update public.bet_wallets set balance=balance+paid where user_id=u;n:=n+1;
 end loop;return n;
end$$;
revoke all on function bet_private.wallet(),bet_private.place(uuid,integer,jsonb),bet_private.settle() from public;
grant execute on function bet_private.wallet(),bet_private.place(uuid,integer,jsonb),bet_private.settle() to authenticated;
create function public.bet_live_wallet() returns numeric language sql security invoker set search_path='' as $$select bet_private.wallet()$$;
create function public.bet_live_place(p_request uuid,p_stake integer,p_picks jsonb) returns uuid language sql security invoker set search_path='' as $$select bet_private.place(p_request,p_stake,p_picks)$$;
create function public.bet_live_settle() returns integer language sql security invoker set search_path='' as $$select bet_private.settle()$$;
revoke all on function public.bet_live_wallet(),public.bet_live_place(uuid,integer,jsonb),public.bet_live_settle() from public;
grant execute on function public.bet_live_wallet(),public.bet_live_place(uuid,integer,jsonb),public.bet_live_settle() to authenticated;