const assert=require('node:assert/strict');
const fs=require('node:fs');
const {PGlite}=require(process.env.PGLITE_PATH||'@electric-sql/pglite');
(async()=>{
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.role() returns text language sql stable as $$select nullif(current_setting('request.jwt.claim.role',true),'')$$;
 grant usage on schema auth to authenticated,service_role;
 insert into auth.users values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');`);
 await db.exec(fs.readFileSync(__dirname+'/../../supabase/migrations/20261222152000_naehen_airlines.sql','utf8'));
 const one='11111111-1111-4111-8111-111111111111',two='22222222-2222-4222-8222-222222222222';
 async function user(uid){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[uid]);await db.exec('set role authenticated');}
 async function cmd(act,data){return (await db.query('select public.naa_command($1,$2::jsonb) q',[act,JSON.stringify(data)])).rows[0].q;}
 async function state(){return (await db.query('select public.naa_state() s')).rows[0].s;}
 await user(one);
 const found=(await db.query("select public.naa_search_airports('kückhoven',20) as a")).rows[0].a;
 assert.equal(found[0].code,'DE-0196');assert.equal(found[0].soft,450);
 await cmd('create',{name:'Test Air',code:'TST',color:'#32acf1',hub:'EDWN'});
 await assert.rejects(cmd('buy',{model:'A320'}),/passt nicht/);
 const plane=(await cmd('buy',{model:'C172'})).plane;
 assert.equal((await state()).airline.cash,9740000);
 await assert.rejects(cmd('route',{plane,destination:'DE-0196',fare:185,rounds:1}),/passt nicht/);
 const q=await cmd('quote',{plane,destination:'EDWL',fare:180,rounds:2});assert.ok(q.distance>100);assert.ok(q.pax<=3);
 await cmd('route',{plane,destination:'EDWL',fare:180,rounds:2});
 assert.equal((await state()).fleet[0].route.destination,'EDWL');
 await assert.rejects(cmd('route',{plane,destination:'EDWL',fare:180,rounds:2}),/bereits/);
 await user(two);await cmd('create',{name:'Rival Air',code:'RVL',color:'#ff8800',hub:'EDWN'});
 await assert.rejects(cmd('sell',{plane}),/Unbekannt/);
 const rival=(await cmd('lease',{model:'C172'})).plane;
 const qr=await cmd('quote',{plane:rival,destination:'EDWL',fare:180,rounds:2});assert.ok(qr.rival_capacity>0);
 let snapshot=await state();assert.equal(snapshot.rankings.length,2);assert.equal(snapshot.traffic.length,1);assert.ok(!JSON.stringify(snapshot).includes(one));
 await db.exec('reset role');
 await db.exec("update naa_internal.routes set next_departure=now()-interval '10 hours'");
 await db.exec('select naa_internal.tick()');const before=(await db.query("select cash,flights,passengers from naa_internal.airlines where owner=$1",[one])).rows[0];assert.equal(before.flights,2);
 await db.exec('select naa_internal.tick()');assert.deepEqual((await db.query("select cash,flights,passengers from naa_internal.airlines where owner=$1",[one])).rows[0],before);
 await user(one);await cmd('stop',{plane});assert.equal((await state()).fleet[0].route,null);
 await cmd('sell',{plane});assert.equal((await state()).fleet.length,0);
 await db.exec('reset role');await db.query("select set_config('request.jwt.claim.role','service_role',false)");await db.exec('set role service_role');
 assert.equal((await db.query("select public.naa_import_airports('[ [\"TST1\",\"\",\"Test\",\"T\",\"DE\",50,4,1,700,0,false,false] ]'::jsonb) n")).rows[0].n,1);
 await db.close();console.log('Airlines: shared world, login boundaries, runway & UL limits, fleet, market, settlement idempotency, sale and import verified.');
})().catch(e=>{console.error(e);process.exit(1)});
