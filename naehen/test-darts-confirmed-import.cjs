const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
(async()=>{
  const {PGlite}=require(process.env.PGLITE_PATH || '@electric-sql/pglite');
  const db=new PGlite();
  const root=path.join(__dirname,'../supabase/migrations');
  const uid='11111111-1111-4111-8111-111111111111';
  await db.exec(`create role anon; create role authenticated;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select '${uid}'::uuid $$;
    grant usage on schema auth to authenticated;
    insert into auth.users values ('${uid}');`);
  for(const name of ['20261217130509_darts_wm_2027.sql','20261217191800_darts_reveal_session_tips.sql'])
    await db.exec(fs.readFileSync(path.join(root,name),'utf8'));
  const sql=fs.readFileSync(path.join(root,'20261218181000_darts_confirmed_result_cron.sql'),'utf8');
  await db.exec(sql.slice(sql.indexOf('create schema'),sql.indexOf('create or replace function darts27_internal.sync_pdc_results')));
  await db.exec('revoke all on all functions in schema darts27_internal from public, anon, authenticated');
  const now='2026-12-19T13:00:00Z';
  await db.exec(`update public.darts27_matches set starts_at=now()+ interval '1 day' where id in (29,34,59);
    set role authenticated; insert into public.darts27_players(nickname) values ('Test');
    insert into public.darts27_tips(match_id,home_score,away_score) values (29,3,1),(34,0,3),(59,0,3);
    reset role; update public.darts27_matches set starts_at='2026-12-18T12:30:00Z' where id in (29,34,59);
    update public.darts27_matches set starts_at='2026-12-18T19:00:00Z' where id=65;`);
  const data=Array.from({length:127},(_,i)=>({id:String(i),type:'fixture',attributes:{
    tournamentID:'10873',tournamentStageID:'2',status:'Fixture'}}));
  const person=(firstName,lastName)=>({firstName,lastName});
  const match=(i,r,x,y,a,b,w,status)=>Object.assign(data[i].attributes,{tournamentStageID:String(r+1),status,
     participant1:x,participant2:y,participant1ID:'A',participant2ID:'B',participant1Score:a,participant2Score:b,winnerParticipantID:w});
  match(0,1,person('Martin','Schindler'),person('Mario','Vandenbogaerde'),3,1,'A','Live');
  match(1,1,person('Henry','Coates'),person('Peter','Wright'),3,1,'A','Result'); // reversed feed order
  match(2,1,person('Ryan','Joyce'),person('Leon','Weber'),3,2,'B','Result'); // inconsistent winner
  match(3,2,person('Luke','Littler'),person('Adam','Sevada'),3,0,'A','Result'); // resolved through round one
  const get=async (q,key)=>(await db.query(q)).rows[0][key];
  const apply=async payload=>(await db.query('select darts27_internal.apply_pdc_results($1::jsonb,$2::timestamptz) as n',[JSON.stringify(payload),now])).rows[0].n;
  const points=async()=>{await db.exec('set role authenticated'); const n=await get('select points from public.darts27_standings','points'); await db.exec('reset role'); return n;};
  await assert.rejects(apply({data,meta:{totalCount:126}}),/Unexpected/);
  assert.equal(await points(),0);
  assert.equal(await apply({data,meta:{totalCount:127}}),2);
  assert.equal(await points(),1);
  assert.equal(await get('select home_score from public.darts27_matches where id=65','home_score'),3);
  assert.equal(await get('select home_score from public.darts27_matches where id=59','home_score'),null);
  data[0].attributes.status='Result';
  data[2].attributes.winnerParticipantID='A';
  assert.equal(await apply({data,meta:{totalCount:127}}),2);
  assert.equal(await points(),4);
  assert.equal(await apply({data,meta:{totalCount:127}}),0);
  await db.exec('set role authenticated');
  await assert.rejects(apply({data,meta:{totalCount:127}}),/permission denied/);
  await db.exec('reset role');
  if(process.env.DARTS_PDC_TEST_FEED){
    const live=JSON.parse(fs.readFileSync(process.env.DARTS_PDC_TEST_FEED,'utf8'));
    const snapshot=(await db.query('select count(*)::int as n from public.darts27_matches where home_score is not null')).rows[0].n;
    const updated=await apply(live);
    assert.ok(updated>0);
    assert.equal(await apply(live),0);
    console.log(`Offizieller Spielstand: ${snapshot} + ${updated} Endstände abgeglichen.`);
  }
  await db.close();
  console.log('PDC-Import: Zwischenstände, Siegerprüfung, Orientierungen, Folgerunde, Punkte, Wiederholung, Berechtigungen geprüft.');
})().catch(err=>{console.error(err.message);process.exitCode=1;});
