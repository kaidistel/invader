begin;
create extension if not exists pg_cron;
create extension if not exists http with schema extensions;
create schema if not exists darts27_internal;
revoke all on schema darts27_internal from public, anon, authenticated;

create or replace function darts27_internal.player_key(name text)
returns text language sql immutable strict set search_path = pg_catalog as $$
  select case cleaned
    when 'rudiestaden' then 'rudivanstaden'
    when 'rudievanstaden' then 'rudivanstaden'
    when 'kamcheng' then 'kamwengcheng'
    when 'davidpijl' then 'davidfidler'
    when 'stefkusters' then 'stefkosters'
    when 'richieedhouse' then 'ritchieedhouse'
    else cleaned end
  from (select regexp_replace(lower(normalize(name,NFD)), '[^a-z]', '', 'g') as cleaned) x;
$$;

-- Internal only. This table's confirmed scores are the input to the existing
-- standings view; repeated imports never increment or duplicate the points.
create or replace function darts27_internal.apply_pdc_results(feed jsonb, checked_at timestamptz)
returns integer language plpgsql set search_path = pg_catalog as $$
declare
  rd integer;
  affected integer;
  total integer := 0;
  entrants jsonb := '{}'::jsonb;
begin
  if jsonb_typeof(feed->'data') is distinct from 'array' then
    raise exception 'Unexpected PDC response';
  end if;
  if jsonb_array_length(feed->'data') <> 127 or feed #>> '{meta,totalCount}' is distinct from '127'
    or (select count(distinct f->>'id') from jsonb_array_elements(feed->'data') f) <> 127
    or exists (
      select 1 from jsonb_array_elements(feed->'data') f
      where f->>'type' is distinct from 'fixture'
         or f #>> '{attributes,tournamentID}' is distinct from '10873'
         or coalesce(f #>> '{attributes,tournamentStageID}', '') !~ '^[2-8]$'
    ) then raise exception 'Unexpected PDC World Championship feed'; end if;

  for rd in 1..7 loop
    -- Resolve later rounds from the recorded winners, not temporary fixture order.
    entrants := entrants || coalesce((
      select jsonb_object_agg(m.id, jsonb_build_array(
        coalesce(m.home_seed, (entrants->m.home_from::text)->>(case when h.home_score>h.away_score then 0 else 1 end)),
        coalesce(m.away_seed, (entrants->m.away_from::text)->>(case when a.home_score>a.away_score then 0 else 1 end))
      ))
      from public.darts27_matches m
      left join public.darts27_matches h on h.id=m.home_from and h.home_score is not null and h.away_score is not null
      left join public.darts27_matches a on a.id=m.away_from and a.home_score is not null and a.away_score is not null
      where m.round_no=rd
    ), '{}'::jsonb);

    with source as (
      select f->'attributes' as p from jsonb_array_elements(feed->'data') f
      where f #>> '{attributes,tournamentStageID}' = (rd+1)::text
    ), candidates as (
      select p,
        darts27_internal.player_key(concat_ws(' ',p #>> '{participant1,firstName}',p #>> '{participant1,lastName}')) as first,
        darts27_internal.player_key(concat_ws(' ',p #>> '{participant2,firstName}',p #>> '{participant2,lastName}')) as second,
        case when jsonb_typeof(p->'participant1Score')='number' and p->>'participant1Score' ~ '^[0-7]$'
             then (p->>'participant1Score')::smallint end as s1,
        case when jsonb_typeof(p->'participant2Score')='number' and p->>'participant2Score' ~ '^[0-7]$'
             then (p->>'participant2Score')::smallint end as s2
      from source
    ), pairings as (
      select m.id, m.starts_at, m.sets_to_win, c.*,
        c.first=n.home as aligned, count(*) over (partition by m.id) as candidates_count
      from public.darts27_matches m
      cross join lateral (select
        darts27_internal.player_key((entrants->m.id::text)->>0) as home,
        darts27_internal.player_key((entrants->m.id::text)->>1) as away
      ) n
      join candidates c on n.home<>'' and n.away<>'' and n.home<>n.away and
        ((n.home=c.first and n.away=c.second) or (n.home=c.second and n.away=c.first))
      where m.round_no=rd and m.home_score is null and m.away_score is null
    ), confirmed as (
      select id, case when aligned then s1 else s2 end as home_score,
        case when aligned then s2 else s1 end as away_score
      from pairings where candidates_count=1 and lower(p->>'status')='result'
        and starts_at<=checked_at and s1<>s2 and greatest(s1,s2)=sets_to_win
        and coalesce(p->>'participant1ID','')<>'' and coalesce(p->>'participant2ID','')<>''
        and (p->>'participant1ID')<>(p->>'participant2ID')
        and p->>'winnerParticipantID'=case when s1>s2 then p->>'participant1ID' else p->>'participant2ID' end
    )
    update public.darts27_matches m
    set home_score=c.home_score, away_score=c.away_score
    from confirmed c where m.id=c.id and m.home_score is null and m.away_score is null;
    get diagnostics affected = row_count;
    total := total+affected;
  end loop;
  return total;
end;
$$;

create or replace function darts27_internal.sync_pdc_results()
returns text language plpgsql set search_path = pg_catalog as $$
declare
  payload jsonb;
  code integer;
  checked_at timestamptz := clock_timestamp();
  london_now timestamp := checked_at at time zone 'Europe/London';
  imported integer;
begin
  -- The job removes itself after the tournament, including a catch-up window.
  if london_now::date > date '2027-01-05' then
    perform cron.unschedule('darts27-confirmed-results');
    return 'Tournament over';
  end if;
  if london_now::date < date '2026-12-11' or
     (london_now::date <= date '2027-01-03' and
       (london_now::date between date '2026-12-24' and date '2026-12-26' or london_now::date=date '2026-12-31'
        or (london_now::time >= time '02:00' and london_now::time < time '12:00'))) then
    return 'Outside result window';
  end if;
  perform set_config('http.curlopt_connecttimeout_msec','3000',true);
  perform set_config('http.curlopt_timeout_msec','8000',true);
  select h.status,h.content::jsonb into code,payload from extensions.http_get(
    'https://fixtures.darts.web.gc.pdcservices.co.uk/v2/?filter=tournamentID:eq:10873&page.size=128'
  ) h;
  if code is distinct from 200 then raise exception 'PDC HTTP %', code; end if;
  imported := darts27_internal.apply_pdc_results(payload,checked_at);
  return format('%s confirmed result(s) imported',imported);
end;
$$;

revoke all on all functions in schema darts27_internal from public, anon, authenticated;
select cron.schedule('darts27-confirmed-results','* * * * *','select darts27_internal.sync_pdc_results()');
commit;
