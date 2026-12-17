import {fetchPdcFixtures,reconcilePdc} from './pdc-feed.mjs';
import {readFile} from 'node:fs/promises';
const DRY=process.argv.includes('--dry-run');
const tournamentDays=new Set(['11','12','13','14','15','16','17','18','19','20','21','22','23','27','28','29','30'].map(d=>'2026-12-'+d).concat(['2027-01-01','2027-01-02','2027-01-03','2027-01-04']));
const now=new Date();
const fixturePath=new URL('./fixtures.json',import.meta.url);
const base=process.env.NAEHEN_SUPABASE_URL;
const key=process.env.NAEHEN_SUPABASE_SECRET_KEY;
async function request(path, {body,prefer}={}){
  const res=await fetch(base.replace(/\/$/,'')+'/rest/v1/darts27_matches'+path,{
    method:body?'PATCH':'GET',signal:AbortSignal.timeout(10000),
    headers:{apikey:key,...(key.startsWith('eyJ')?{authorization:'Bearer '+key}:{}),...(body?{'content-type':'application/json',prefer}: {})},
    ...(body?{body:JSON.stringify(body)}:{})
  });
  if(!res.ok)throw Error('Resultatabgleich: NÄHEN Data API HTTP '+res.status);
  return res.json();
}
async function main(){
  if(!DRY && !tournamentDays.has(now.toISOString().slice(0,10)))return console.log('Kein Spieltag der WM 2026/27.');
  if(!DRY&&(!base||!key))return console.log('Ergebnisabgleich nicht konfiguriert.');
  if(!DRY&&new URL(base).hostname!=='hcnpgqfkeqxuihhxvnwl.supabase.co')throw Error('Unerwartetes Zielprojekt.');
  const [rows,feed]=await Promise.all([DRY?readFile(fixturePath,'utf8').then(JSON.parse):request('?select=*&order=id'),fetchPdcFixtures()]);
  if(!Array.isArray(rows)||rows.length!==127)throw Error('NÄHEN-Turnierbaum unvollständig.');
  const result=reconcilePdc(rows,feed,now.getTime());
  let updated=0;
  if(!DRY) for(const [id,delta] of result.patches){
    const filter='?id=eq.'+id+(delta.starts_at?'&starts_at=is.null':'')+(delta.home_score!=null?'&home_score=is.null':'')+'&select=id';
    const write=await request(filter,{body:delta,prefer:'return=representation'});
    if(write.length===1)updated++;
  }
  console.log(JSON.stringify({matches:rows.length,matched:result.byId.size,pending:result.patches.size,updated,live:result.live.size,manualReview:result.review}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
