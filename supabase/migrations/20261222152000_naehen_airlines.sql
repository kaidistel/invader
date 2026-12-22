begin;
create schema if not exists naa_internal;
revoke all on schema naa_internal from public,anon,authenticated;
create table if not exists naa_internal.airports (
 code text primary key, iata text not null, name text not null, city text not null, country text not null,
 lat double precision not null, lon double precision not null, kind integer not null check(kind between 1 and 3),
 hard integer not null check(hard>=0), soft integer not null check(soft>=0), ul boolean not null, scheduled boolean not null
);
create index if not exists naa_airports_iata on naa_internal.airports(iata);
create table if not exists naa_internal.models (id text primary key, info jsonb not null);
create table if not exists naa_internal.airlines (
 id uuid primary key default gen_random_uuid(), owner uuid not null unique references auth.users(id) on delete cascade,
 name text not null check(length(name) between 2 and 32), code text unique not null check(code ~ '^[A-Z]{3}$'),
 color text not null check(color ~ '^#[0-9a-fA-F]{6}$'), hub text not null references naa_internal.airports(code),
 cash bigint not null default 10000000, revenue bigint not null default 0, expense bigint not null default 0,
 passengers bigint not null default 0, flights int not null default 0, created_at timestamptz not null default now()
);
create table if not exists naa_internal.fleet (
 id uuid primary key default gen_random_uuid(), airline uuid not null references naa_internal.airlines(id) on delete cascade,
 model text not null references naa_internal.models(id), registration text not null unique, leased boolean not null, name text not null default '',
 created_at timestamptz not null default now(), charge_at timestamptz not null default now(), hours numeric not null default 0
);
create table if not exists naa_internal.routes (
 id uuid primary key default gen_random_uuid(), airline uuid not null references naa_internal.airlines(id) on delete cascade,
 plane uuid not null unique references naa_internal.fleet(id) on delete cascade, destination text not null references naa_internal.airports(code),
 fare int not null check(fare between 5 and 2500), rounds int not null check(rounds between 1 and 4), distance integer not null,
 duration int not null check(duration>0), next_departure timestamptz not null, stopping boolean not null default false,
 passengers bigint not null default 0, profit bigint not null default 0, rotations int not null default 0,
 booked_pax int not null default 0, booked_revenue bigint not null default 0, booked_cost bigint not null default 0, booked_delay int not null default 0
);
create index if not exists naa_routes_departure on naa_internal.routes(next_departure);
create table if not exists naa_internal.log (
 id bigint generated always as identity primary key, airline uuid not null references naa_internal.airlines(id) on delete cascade,
 occurred_at timestamptz not null, kind text not null, label text not null, amount bigint not null
);
create index if not exists naa_log_airline_time on naa_internal.log(airline,occurred_at desc);
alter table naa_internal.airports enable row level security;
alter table naa_internal.models enable row level security;
alter table naa_internal.airlines enable row level security;
alter table naa_internal.fleet enable row level security;
alter table naa_internal.routes enable row level security;
alter table naa_internal.log enable row level security;
revoke all on all tables in schema naa_internal from public,anon,authenticated;
-- All gameplay tables are private. Only the authenticated RPC boundary can access them.
create or replace function public.naa_import_airports(p_rows jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Forbidden';end if;
 if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)>2000 then raise exception 'Bad batch';end if;
 if jsonb_array_length(p_rows)=0 then return (select count(*)::int from naa_internal.airports);end if;
 insert into naa_internal.airports(code,iata,name,city,country,lat,lon,kind,hard,soft,ul,scheduled)
 select a->>0,a->>1,a->>2,a->>3,a->>4,(a->>5)::double precision,(a->>6)::double precision,(a->>7)::int,(a->>8)::int,(a->>9)::int,(a->>10)::boolean,(a->>11)::boolean
 from jsonb_array_elements(p_rows) a
 on conflict(code) do update set iata=excluded.iata,name=excluded.name,city=excluded.city,country=excluded.country,lat=excluded.lat,lon=excluded.lon,
 kind=excluded.kind,hard=excluded.hard,soft=excluded.soft,ul=excluded.ul,scheduled=excluded.scheduled;
 get diagnostics n = row_count;return n;
end $$;
revoke all on function public.naa_import_airports(jsonb) from public,anon,authenticated;
grant execute on function public.naa_import_airports(jsonb) to service_role;

insert into naa_internal.models(id,info) select m->>'id',m from jsonb_array_elements($models$[{"id":"P92","name":"Tecnam P92 Echo","class":1,"seats":1,"range":800,"speed":185,"runway":400,"soft":true,"buy":95000,"lease":8500,"daily":140,"km":0.55,"turn":20,"source":"https://tecnam.com/aircraft/p92-echo-mkii/"},{"id":"C172","name":"Cessna 172 Skyhawk","class":2,"seats":3,"range":1000,"speed":220,"runway":550,"soft":true,"buy":260000,"lease":22000,"daily":320,"km":0.9,"turn":25,"source":"https://specialmissions.txtav.com/en/training"},{"id":"C208","name":"Cessna Grand Caravan EX","class":3,"seats":9,"range":1450,"speed":330,"runway":700,"soft":true,"buy":2450000,"lease":180000,"daily":2200,"km":2.1,"turn":35,"source":"https://txtav.com/en/products/caravan-comparison"},{"id":"DHC6","name":"DHC-6 Twin Otter","class":3,"seats":19,"range":1000,"speed":300,"runway":550,"soft":true,"buy":5800000,"lease":390000,"daily":3700,"km":3.4,"turn":35,"source":"https://dehavilland.com/en/aircraft/twin-otter"},{"id":"AT76","name":"ATR 72-600","class":3,"seats":72,"range":1300,"speed":510,"runway":1350,"soft":false,"buy":16000000,"lease":750000,"daily":7200,"km":5.3,"turn":45,"source":"https://www.atr-aircraft.com/regional-mobility/regional-aircraft/atr-72-600/"},{"id":"E190","name":"Embraer E190-E2","class":4,"seats":110,"range":5100,"speed":790,"runway":1700,"soft":false,"buy":28000000,"lease":1200000,"daily":9700,"km":7.8,"turn":45,"source":"https://www.embraercommercialaviation.com/wp-content/uploads/2025/04/E190-E2_Spec.pdf"},{"id":"BCS3","name":"Airbus A220-300","class":4,"seats":145,"range":6000,"speed":820,"runway":1900,"soft":false,"buy":34000000,"lease":1500000,"daily":12000,"km":8.8,"turn":45,"source":"https://www.airbus.com/en/products-services/commercial-aircraft/passenger-aircraft"},{"id":"A320","name":"Airbus A320neo","class":4,"seats":180,"range":6000,"speed":825,"runway":2000,"soft":false,"buy":41000000,"lease":1900000,"daily":15000,"km":11.0,"turn":45,"source":"https://www.airbus.com/en/products-services/commercial-aircraft/passenger-aircraft/a320-family"},{"id":"A21N","name":"Airbus A321neo","class":4,"seats":220,"range":7000,"speed":830,"runway":2200,"soft":false,"buy":48000000,"lease":2200000,"daily":17200,"km":12.5,"turn":50,"source":"https://www.airbus.com/en/products-services/commercial-aircraft/passenger-aircraft/a320-family"},{"id":"B738","name":"Boeing 737-800","class":4,"seats":189,"range":5200,"speed":825,"runway":2000,"soft":false,"buy":29000000,"lease":1500000,"daily":13500,"km":13.0,"turn":45,"source":"https://www.boeing.com/commercial/737max"},{"id":"B38M","name":"Boeing 737 MAX 8","class":4,"seats":189,"range":6200,"speed":830,"runway":1950,"soft":false,"buy":41000000,"lease":1900000,"daily":15000,"km":10.5,"turn":45,"source":"https://www.boeing.com/Commercial/737MAX"},{"id":"A339","name":"Airbus A330-900neo","class":5,"seats":285,"range":12500,"speed":860,"runway":2700,"soft":false,"buy":87000000,"lease":4000000,"daily":28500,"km":28,"turn":90,"source":"https://www.airbus.com/en/products-services/commercial-aircraft/passenger-aircraft"},{"id":"A359","name":"Airbus A350-900","class":5,"seats":315,"range":14500,"speed":900,"runway":2800,"soft":false,"buy":110000000,"lease":5200000,"daily":34500,"km":29,"turn":90,"source":"https://www.airbus.com/en/products-services/commercial-aircraft/passenger-aircraft"},{"id":"B789","name":"Boeing 787-9","class":5,"seats":290,"range":14000,"speed":900,"runway":2800,"soft":false,"buy":102000000,"lease":4800000,"daily":32500,"km":28,"turn":90,"source":"https://www.boeing.com/commercial/787"}]$models$::jsonb) m on conflict(id) do nothing;

insert into naa_internal.airports(code,iata,name,city,country,lat,lon,kind,hard,soft,ul,scheduled) select a->>0,a->>1,a->>2,a->>3,a->>4,(a->>5)::double precision,(a->>6)::double precision,(a->>7)::int,(a->>8)::int,(a->>9)::int,(a->>10)::boolean,(a->>11)::boolean from jsonb_array_elements($seed$[["BIKF","KEF","Keflavik International Airport","Reykjavík","IS",63.985,-22.6056,3,3065,0,false,true],["DE-0196","","Erkelenz-Kückhoven","Erkelenz","DE",51.06481,6.3596,1,0,450,true,false],["EDDB","BER","Berlin Brandenburg Airport","Berlin","DE",52.36174,13.50234,3,4000,0,false,true],["EDDF","FRA","Frankfurt Main Airport","Frankfurt am Main","DE",50.02671,8.55835,3,4000,0,false,true],["EDDG","FMO","Münster Osnabrück Airport","Greven","DE",52.13382,7.68848,3,2170,0,false,true],["EDDH","HAM","Hamburg Helmut Schmidt Airport","Hamburg","DE",53.6304,9.98823,3,3666,0,false,true],["EDDK","CGN","Cologne Bonn Airport","Köln (Cologne)","DE",50.8659,7.14274,3,3815,0,false,true],["EDDL","DUS","Düsseldorf Airport","Düsseldorf","DE",51.2895,6.76678,3,3000,0,false,true],["EDDM","MUC","Munich Airport","Munich","DE",48.3538,11.7861,3,4000,0,false,true],["EDDV","HAJ","Hannover Airport","Hannover","DE",52.4611,9.68508,3,3790,0,false,true],["EDDW","BRE","Bremen Airport","Bremen","DE",53.04679,8.78932,3,2634,0,false,true],["EDKA","AAH","Aachen-Merzbrück Airport","Aachen","DE",50.82305,6.18639,1,1160,0,false,false],["EDLE","ESS","Essen-Mülheim Airport","Essen","DE",51.4023,6.93733,1,1553,0,false,false],["EDLN","MGL","Mönchengladbach Airport","Mönchengladbach","DE",51.23028,6.50444,2,1200,0,false,false],["EDLP","PAD","Paderborn Lippstadt Airport","Büren","DE",51.61253,8.61746,3,2180,0,false,true],["EDLV","NRN","Weeze (Niederrhein) Airport","Weeze","DE",51.60136,6.14123,3,2440,0,false,true],["EDLW","DTM","Dortmund Airport","Dortmund","DE",51.5183,7.61224,3,2000,0,false,true],["EDWE","EME","Emden Airport","Emden","DE",53.39111,7.2275,1,1300,0,false,true],["EDWG","AGE","Wangerooge Airport","Wangerooge","DE",53.78254,7.91958,1,850,500,false,true],["EDWI","WVN","JadeWeser Airport","Wilhelmshaven","DE",53.50222,8.05222,1,1459,0,false,false],["EDWJ","JUI","Juist Airport","Juist","DE",53.68142,7.0564,1,700,475,false,true],["EDWL","LGO","Langeoog","Langeoog","DE",53.74238,7.49634,1,600,0,false,false],["EDWN","","Nordhorn-Lingen (Klausheide)","Klausheide","DE",52.4575,7.18222,1,900,0,false,false],["EDWQ","","Ganderkesee Atlas Airfield","Ganderkesee","DE",53.03611,8.50556,1,836,0,false,false],["EDWR","BMK","Borkum Airport","Borkum","DE",53.59639,6.70917,1,1000,920,false,true],["EDWY","NRD","Norderney Airport","Norderney","DE",53.70694,7.23,1,1000,0,false,true],["EDWZ","BMR","Baltrum Airport","Baltrum","DE",53.72485,7.37326,1,360,0,false,true],["EDXB","HEI","Heide-Büsum Airport","Oesterdeichstrich","DE",54.15333,8.90167,1,720,0,false,true],["EDXH","HGL","Helgoland-Düne Airport","Helgoland","DE",54.18528,7.91583,1,480,0,false,true],["EDXJ","QHU","Husum-Schwesing Airport","Husum","DE",54.51,9.13833,1,1450,0,false,false],["EGLL","LHR","London Heathrow Airport","London","GB",51.47075,-0.45991,3,3901,0,false,true],["EGMC","SEN","London Southend Airport","Southend-on-Sea, Essex","GB",51.57056,0.69363,2,1856,0,false,true],["EGSS","STN","London Stansted Airport","London, Essex","GB",51.885,0.235,3,3049,0,false,true],["EHAM","AMS","Amsterdam Airport Schiphol","Amsterdam","NL",52.3086,4.76389,3,3800,0,false,true],["EHEH","EIN","Eindhoven Airport","Eindhoven","NL",51.4501,5.37453,3,3000,0,false,true],["EHGG","GRQ","Groningen Airport Eelde","Groningen","NL",53.11911,6.57765,3,2500,0,false,true],["EHRD","RTM","Rotterdam The Hague Airport","Rotterdam","NL",51.9569,4.43722,3,2200,0,false,true],["EKCH","CPH","Copenhagen Kastrup Airport","Copenhagen","DK",55.6179,12.656,3,3600,0,false,true],["ENBO","BOO","Bodø Airport","Bodø","NO",67.2692,14.3653,3,2794,0,false,true],["EPWA","WAW","Warsaw Chopin Airport","Warsaw","PL",52.1657,20.9671,3,3690,0,false,true],["HECA","CAI","Cairo International Airport","Cairo","EG",30.11153,31.39669,3,4000,0,false,true],["HEGN","HRG","Hurghada International Airport","Hurghada","EG",27.17678,33.79669,3,4015,0,false,true],["KJFK","JFK","John F. Kennedy International Airport","New York","US",40.63945,-73.77932,3,4423,0,false,true],["KLAX","LAX","Los Angeles International Airport","Los Angeles","US",33.9425,-118.408,3,3930,0,false,true],["LATI","TIA","Tirana International Airport Mother Teresa","Rinas","AL",41.4147,19.7206,3,3000,0,false,true],["LEBL","BCN","Josep Tarradellas Barcelona-El Prat Airport","Barcelona","ES",41.2971,2.07846,3,3353,0,false,true],["LEMD","MAD","Adolfo Suárez Madrid–Barajas Airport","Madrid","ES",40.49341,-3.57225,3,4350,0,false,true],["LEPA","PMI","Palma de Mallorca Airport","Palma de Mallorca","ES",39.5517,2.73881,3,3270,0,false,true],["LFPG","CDG","Charles de Gaulle International Airport","Paris (Roissy-en-France, Val-d'Oise)","FR",49.00896,2.55412,3,4215,440,false,true],["LIMC","MXP","Milan Malpensa International Airport","Ferno (VA)","IT",45.6306,8.72811,3,3920,0,false,true],["LIME","BGY","Il Caravaggio International Airport","Orio al Serio (BG)","IT",45.66936,9.70885,3,2874,0,false,true],["LIRF","FCO","Rome–Fiumicino Leonardo da Vinci International Airport","Rome","IT",41.80453,12.252,3,3902,0,false,true],["LJLJ","LJU","Ljubljana Jože Pučnik Airport","Zgornji Brnik","SI",46.2237,14.4576,3,3300,0,false,true],["LOWW","VIE","Vienna International Airport","Vienna","AT",48.1103,16.5697,3,3600,0,false,true],["LROP","OTP","Bucharest Henri Coandă International Airport","Otopeni","RO",44.57179,26.10328,3,3500,0,false,true],["LSZH","ZRH","Zürich Airport","Zurich","CH",47.45806,8.54806,3,3700,308,false,true],["LSZS","SMV","Engadin Airport","Samedan","CH",46.5341,9.88411,2,1800,0,false,false],["LTFM","IST","İstanbul Airport","Istanbul","TR",41.27487,28.73214,3,4100,0,false,true],["OMDB","DXB","Dubai International Airport","Dubai","AE",25.24979,55.37099,3,4447,0,false,true],["RJTT","HND","Tokyo Haneda International Airport","Tokyo","JP",35.54968,139.78696,3,3360,0,false,true],["VHHH","HKG","Hong Kong International Airport","Hong Kong","HK",22.31184,113.91486,3,3800,0,false,true],["VNLK","LUA","Tenzing-Hillary Airport","Lukla","NP",27.68677,86.72948,2,527,0,false,true],["WSSS","SIN","Singapore Changi Airport","Singapore","SG",1.35019,103.994,3,4000,0,false,true]]$seed$::jsonb) a on conflict(code) do nothing;

create or replace function naa_internal.fits(a naa_internal.airports,m jsonb) returns boolean language sql immutable set search_path='' as $$
 select (not a.ul or (m->>'class')::int=1)
  and (case a.kind when 1 then 3 when 2 then 4 else 5 end)>=(m->>'class')::int
  and greatest(a.hard,case when (m->>'soft')::boolean then a.soft else 0 end)>=(m->>'runway')::int;
$$;
create or replace function naa_internal.distance(a naa_internal.airports,b naa_internal.airports) returns int language sql immutable set search_path='' as $$
 select round(6371*2*asin(sqrt(least(1.0, power(sin(radians(b.lat-a.lat)/2),2)+cos(radians(a.lat))*cos(radians(b.lat))*power(sin(radians(b.lon-a.lon)/2),2)))))::int;
$$;
create or replace function naa_internal.airport_json(a naa_internal.airports) returns jsonb language sql immutable set search_path='' as $$
 select to_jsonb(a);
$$;

create or replace function naa_internal.quote(p_airline uuid,p_plane uuid,p_dest text,p_fare int,p_rounds int,p_time timestamptz) returns jsonb
language plpgsql set search_path='' as $$
declare
 al naa_internal.airlines; pl naa_internal.fleet; a naa_internal.airports;b naa_internal.airports; m jsonb;
 km int; mins int; seats int; base_demand numeric; rivals numeric; reference_fare numeric;
 quality numeric; pax int; rev bigint; cost bigint; delay_minutes int; month_no int;
begin
 select * into al from naa_internal.airlines where id=p_airline;
 select * into pl from naa_internal.fleet where id=p_plane and airline=p_airline;
 if pl.id is null then raise exception 'Unbekanntes Flugzeug';end if;
 select info into m from naa_internal.models where id=pl.model;
 select * into a from naa_internal.airports where code=al.hub;
 select * into b from naa_internal.airports where code=p_dest;
 if b.code is null or a.code=b.code then raise exception 'Bitte anderes Ziel wählen';end if;
 if not naa_internal.fits(a,m) or not naa_internal.fits(b,m) then raise exception 'Flugzeugtyp passt nicht zur Piste oder Flugplatzklasse';end if;
 km:=naa_internal.distance(a,b);
 if km<10 or km>(m->>'range')::int then raise exception 'Strecke liegt außerhalb des Spiel-Reichweitenbereichs';end if;
 if p_fare not between 5 and 2500 or p_rounds not between 1 and 4 then raise exception 'Ungültiger Preis oder Frequenz';end if;
 seats:=(m->>'seats')::int;
 mins:=ceil(60.0*km/(m->>'speed')::int)+case when (m->>'class')::int>=4 then 25 else 12 end;
 if p_rounds>1 and 2*p_rounds*(mins+(m->>'turn')::int)>1440 then raise exception 'Zu viele Umläufe für 24 Stunden';end if;
 -- Demand is a transparent simulated market, not real live passenger data.
 month_no:=extract(month from p_time at time zone 'UTC');
 base_demand:=case least(a.kind,b.kind) when 1 then (case when a.ul or b.ul then 3 when a.soft>0 or b.soft>0 then 12 else 24 end)
 when 2 then 140 else 520 end;
 base_demand:=base_demand*(case when a.scheduled and b.scheduled then 1.15 else 0.75 end)
 * (case when km<180 then 0.70 when km<3000 then 1.15 when km>9000 then 0.8 else 1 end)
 * (case when month_no between 6 and 8 then 1.25 when month_no in (12,1) and (a.country in ('ES','EG','AE') or b.country in ('ES','EG','AE')) then 1.25 else 1 end)
 * (0.75+get_byte(decode(md5(least(a.code,b.code)||greatest(a.code,b.code)),'hex'),0)::numeric/510);
 reference_fare:=case when (m->>'class')::int<=2 then 120+km*0.8 when (m->>'class')::int=3 then 42+km*.14 else 32+km*.075 end;
 quality:=greatest(.15,least(2.5,power(reference_fare/greatest(p_fare,5),1.25)));
 select coalesce(sum((mo.info->>'seats')::int*r.rounds*greatest(.15,least(2.5,power(reference_fare/greatest(r.fare,5),1.25)))),0)
 into rivals from naa_internal.routes r join naa_internal.airlines other on other.id=r.airline
 join naa_internal.fleet f on f.id=r.plane join naa_internal.models mo on mo.id=f.model
 where r.plane<>p_plane and not r.stopping and ((other.hub=a.code and r.destination=b.code) or (other.hub=b.code and r.destination=a.code));
 pax:=greatest(0,least(seats,round(base_demand*quality/(p_rounds*(1+rivals/(seats*p_rounds)))::numeric)::int));
 -- One round trip; leasing charged separately per day. Costs include fuel, airport/crew/maintenance reserves.
 rev:=2*pax*(p_fare+case when seats>=50 then 14 when seats>=9 then 5 else 0 end);
 cost:=round(2*(km*(m->>'km')::numeric+(case a.kind when 1 then 8 when 2 then 100 else 320 end)
 +(case b.kind when 1 then 8 when 2 then 100 else 320 end)+seats*7+mins*(case when seats>=50 then 10 when seats>=9 then 3 else .6 end)))::bigint;
 delay_minutes:=case when get_byte(decode(md5(p_plane::text||p_time::text),'hex'),0)<28 then 15+get_byte(decode(md5(p_time::text||p_plane::text),'hex'),1)%31 else 0 end;
 return jsonb_build_object('distance',km,'duration',mins,'seats',seats,'daily_demand',round(base_demand),'rival_capacity',round(rivals),
 'reference_fare',round(reference_fare),'pax',pax,'occupancy',round(100.0*pax/seats),'revenue',rev,'cost',cost,'profit',rev-cost,
 'lease_daily',case when pl.leased then (m->>'daily')::int else 0 end,'delay',delay_minutes,'cycle',2*(mins+(m->>'turn')::int));
end $$;

create or replace function naa_internal.tick(p_now timestamptz default now()) returns void language plpgsql set search_path='' as $$
declare
 r naa_internal.routes; f naa_internal.fleet; a naa_internal.airlines;m jsonb;q jsonb;
 n int;days int; debit bigint; settled_at timestamptz; step_minutes int; delta bigint;
begin
 perform pg_advisory_xact_lock(6522901);
 for f in select * from naa_internal.fleet where leased and charge_at+interval '1 day'<=p_now loop
  days:=least(365,floor(extract(epoch from (p_now-f.charge_at))/86400)::int);
  select info into m from naa_internal.models where id=f.model;
  debit:=days*(m->>'daily')::bigint;
  update naa_internal.fleet set charge_at=charge_at+days*interval '1 day' where id=f.id;
  update naa_internal.airlines set cash=cash-debit,expense=expense+debit where id=f.airline;
  insert into naa_internal.log(airline,occurred_at,kind,label,amount) values(f.airline,p_now,'lease',f.registration||' · Leasing '||days||' Tage',-debit);
 end loop;
 for r in select * from naa_internal.routes order by next_departure,id loop
  select * into f from naa_internal.fleet where id=r.plane;
  select info into m from naa_internal.models where id=f.model;
  n:=0;
  loop
   settled_at:=r.next_departure+make_interval(mins=>2*r.duration+(m->>'turn')::int+r.booked_delay);
   exit when settled_at>p_now or n>=120;
   n:=n+1;delta:=r.booked_revenue-r.booked_cost;
   update naa_internal.airlines set cash=cash+delta,revenue=revenue+r.booked_revenue,expense=expense+r.booked_cost,passengers=passengers+2*r.booked_pax,flights=flights+2 where id=r.airline returning * into a;
   update naa_internal.fleet set hours=hours+(2*r.duration/60.0) where id=f.id;
   insert into naa_internal.log(airline,occurred_at,kind,label,amount) values(r.airline,settled_at,'flight',a.hub||' ↔ '||r.destination||' · '||(2*r.booked_pax)||' Pax',delta);
   if r.stopping or a.cash < -500000 then delete from naa_internal.routes where id=r.id;exit;end if;
   step_minutes:=greatest(1440/r.rounds,2*(r.duration+(m->>'turn')::int)+r.booked_delay);
   r.next_departure:=r.next_departure+make_interval(mins=>step_minutes);
   -- If the catalog changes, retire the route rather than abort the simulation.
   begin q:=naa_internal.quote(r.airline,r.plane,r.destination,r.fare,r.rounds,r.next_departure);
   exception when others then delete from naa_internal.routes where id=r.id;exit;end;
   update naa_internal.routes set next_departure=r.next_departure,passengers=passengers+2*r.booked_pax,profit=profit+delta,rotations=rotations+1,
   booked_pax=(q->>'pax')::int,booked_revenue=(q->>'revenue')::bigint,booked_cost=(q->>'cost')::bigint,booked_delay=(q->>'delay')::int
   where id=r.id returning * into r;
  end loop;
 end loop;
end $$;

create or replace function public.naa_search_airports(p_query text default '',p_limit int default 24) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare query text:=lower(left(coalesce(p_query,''),80)); result jsonb;
begin
 if auth.uid() is null then raise exception 'Bitte anmelden';end if;
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into result from (
 select * from naa_internal.airports
 where (query='' or lower(code)=query or lower(iata)=query or lower(name) like '%'||query||'%' or lower(city) like '%'||query||'%')
 order by case when lower(code)=query or (iata<>'' and lower(iata)=query) then 0
 when code in ('EDDG','EDLW','EDWN','EDWL','DE-0196','EGLL','EGMC') then 1
 when lower(name) like query||'%' then 2 else 3 end,kind desc,name limit least(greatest(coalesce(p_limit,24),1),60)
 )x;
 return result;
end $$;

create or replace function public.naa_state() returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); a naa_internal.airlines; j jsonb;
begin
 if uid is null then raise exception 'Bitte anmelden';end if;
 perform naa_internal.tick();
 select * into a from naa_internal.airlines where owner=uid;
 select jsonb_build_object(
 'catalog_count',(select count(*) from naa_internal.airports),
 'airline',case when a.id is null then null else to_jsonb(a)-'owner' end,
 'hub',(select to_jsonb(h) from naa_internal.airports h where h.code=a.hub),
 'fleet',(select coalesce(jsonb_agg(to_jsonb(f)||jsonb_build_object('model_info',m.info,'route',to_jsonb(r),'destination_info',to_jsonb(d)) order by f.created_at),'[]'::jsonb)
 from naa_internal.fleet f join naa_internal.models m on m.id=f.model left join naa_internal.routes r on r.plane=f.id left join naa_internal.airports d on d.code=r.destination where f.airline=a.id),
 'ledger',(select coalesce(jsonb_agg(to_jsonb(l) order by l.occurred_at desc,l.id desc),'[]'::jsonb) from (select id,occurred_at,kind,label,amount from naa_internal.log where airline=a.id order by occurred_at desc,id desc limit 60) l),
 'rankings',(select coalesce(jsonb_agg(to_jsonb(w) order by w.value desc),'[]'::jsonb) from (select al.name,al.code,al.color,al.hub,al.cash,al.revenue,al.expense,al.passengers,al.flights,
 al.cash+coalesce((select sum(round((m.info->>'buy')::numeric*.65)) from naa_internal.fleet f join naa_internal.models m on m.id=f.model where f.airline=al.id and not f.leased),0) as value,
 (select count(*) from naa_internal.fleet f where f.airline=al.id) as planes from naa_internal.airlines al order by value desc limit 100) w),
 'traffic',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select r.id,al.name airline,al.code airline_code,al.color,
 f.registration,f.model,r.next_departure,r.duration,r.booked_delay, (m.info->>'turn')::int as turnaround,
 b.code origin,b.iata origin_iata,b.lat lat1,b.lon lon1,d.code destination,d.iata destination_iata,d.lat lat2,d.lon lon2
 from naa_internal.routes r join naa_internal.airlines al on al.id=r.airline join naa_internal.fleet f on f.id=r.plane join naa_internal.models m on m.id=f.model
 join naa_internal.airports b on b.code=al.hub join naa_internal.airports d on d.code=r.destination order by r.next_departure limit 500)x),
 'server_time',now()) into j;
 return j;
end $$;

create or replace function public.naa_command(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); a naa_internal.airlines; f naa_internal.fleet; m jsonb; h naa_internal.airports;
 price bigint;q jsonb; plane_id uuid; dest text; fare int; rounds int; start_at timestamptz; suffix int; r naa_internal.routes;
begin
 if uid is null then raise exception 'Bitte anmelden';end if;
 if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'Ungültige Eingabe';end if;
 perform naa_internal.tick();
 select * into a from naa_internal.airlines where owner=uid;
 if p_action='create' then
  if a.id is not null then raise exception 'Du hast bereits eine Airline';end if;
  select * into h from naa_internal.airports where code=p_data->>'hub';
  if h.code is null or greatest(h.hard,h.soft)<400 then raise exception 'Heimatflugplatz hat keine geeignete bekannte Piste';end if;
  insert into naa_internal.airlines(owner,name,code,color,hub) values(uid,trim(p_data->>'name'),upper(trim(p_data->>'code')),p_data->>'color',h.code) returning * into a;
  insert into naa_internal.log(airline,occurred_at,kind,label,amount) values(a.id,now(),'capital','Startkapital',10000000);
  return jsonb_build_object('ok',true);
 end if;
 if a.id is null then raise exception 'Gründe zuerst deine Airline';end if;
 if p_action='buy' or p_action='lease' then
  select info into m from naa_internal.models where id=p_data->>'model';
  select * into h from naa_internal.airports where code=a.hub;
  if m is null or not naa_internal.fits(h,m) then raise exception 'Dieser Flugzeugtyp passt nicht zum Heimatflugplatz';end if;
  price:=(m->>(case when p_action='buy' then 'buy' else 'lease' end))::bigint;
  if a.cash<price then raise exception 'Nicht genug Kapital';end if;
  if (select count(*) from naa_internal.fleet where airline=a.id)>=30 then raise exception 'Flottenlimit erreicht (30)';end if;
  plane_id:=gen_random_uuid();
  insert into naa_internal.fleet(id,airline,model,registration,leased) values(plane_id,a.id,m->>'id',a.code||'-'||upper(left(replace(plane_id::text,'-',''),6)),p_action='lease');
  update naa_internal.airlines set cash=cash-price,expense=expense+case when p_action='lease' then price else 0 end where id=a.id;
  insert into naa_internal.log(airline,occurred_at,kind,label,amount) values(a.id,now(),p_action,m->>'name',-price);
  return jsonb_build_object('ok',true,'plane',plane_id);
 end if;
 plane_id:=(p_data->>'plane')::uuid;
 select * into f from naa_internal.fleet where airline=a.id and id=plane_id;
 if f.id is null then raise exception 'Unbekanntes eigenes Flugzeug';end if;
 if p_action='quote' or p_action='route' then
  dest:=p_data->>'destination';fare:=(p_data->>'fare')::int;rounds:=(p_data->>'rounds')::int;
  if fare is null or rounds is null then raise exception 'Preis und Frequenz fehlen';end if;
  start_at:=now()+interval '1 minute';
  if p_data->>'departure' is not null and p_data->>'departure'<>'' then
    start_at:=((now() at time zone 'UTC')::date+(p_data->>'departure')::time) at time zone 'UTC';
    if start_at<=now()+interval '1 minute' then start_at:=start_at+interval '1 day';end if;
  end if;
  q:=naa_internal.quote(a.id,f.id,dest,fare,rounds,start_at);
  if p_action='quote' then return q;end if;
  if a.cash<(q->>'cost')::bigint then raise exception 'Nicht genug Betriebskapital';end if;
  if exists(select 1 from naa_internal.routes where plane=f.id) then raise exception 'Flugzeug hat bereits einen Umlauf';end if;
  insert into naa_internal.routes(airline,plane,destination,fare,rounds,distance,duration,next_departure,booked_pax,booked_revenue,booked_cost,booked_delay)
  values(a.id,f.id,dest,fare,rounds,(q->>'distance')::int,(q->>'duration')::int,start_at,(q->>'pax')::int,(q->>'revenue')::bigint,(q->>'cost')::bigint,(q->>'delay')::int);
  return jsonb_build_object('ok',true);
 elsif p_action='stop' then
  select * into r from naa_internal.routes where plane=f.id;
  if r.id is null then raise exception 'Kein Umlauf';end if;
  if r.next_departure>now() then delete from naa_internal.routes where id=r.id;else update naa_internal.routes set stopping=true where id=r.id;end if;
  return jsonb_build_object('ok',true);
 elsif p_action='sell' then
  if exists(select 1 from naa_internal.routes where plane=f.id) then raise exception 'Beende zunächst den laufenden Umlauf';end if;
  select info into m from naa_internal.models where id=f.model;
  price:=case when f.leased then 0 else round((m->>'buy')::numeric*.65)::bigint end;
  delete from naa_internal.fleet where id=f.id;
  update naa_internal.airlines set cash=cash+price where id=a.id;
  insert into naa_internal.log(airline,occurred_at,kind,label,amount) values(a.id,now(),'sell',f.registration,price);
  return jsonb_build_object('ok',true);
 elsif p_action='rename' then
  update naa_internal.fleet set name=left(trim(coalesce(p_data->>'name','')),32) where id=f.id;
  return jsonb_build_object('ok',true);
 end if;
 raise exception 'Unbekannte Aktion';
end $$;

revoke all on all functions in schema naa_internal from public,anon,authenticated;
revoke all on function public.naa_search_airports(text,int),public.naa_state(),public.naa_command(text,jsonb) from public,anon,authenticated;
grant execute on function public.naa_search_airports(text,int),public.naa_state(),public.naa_command(text,jsonb) to authenticated;
-- Existing cron extension was provisioned for the Darts game. No external API or paid service is needed.
do $$ begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
  perform cron.schedule('naa-airline-settlement','*/5 * * * *','select naa_internal.tick()');
 end if;
end $$;
commit;
