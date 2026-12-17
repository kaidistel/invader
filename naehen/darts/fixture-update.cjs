#!/usr/bin/env node
const fs=require('node:fs');
const fixtures=require('./fixtures.json');
const byId=new Map(fixtures.map(x=>[x.id,x]));
const own=(o,k)=>Object.hasOwn(o,k);
try {
  const changes=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  if(!Array.isArray(changes)||!changes.length)throw Error('Eine nicht leere JSON-Liste ist erforderlich.');
  const fields=['id','starts_at','session_order','home_score','away_score'];
  const statements=changes.map(change=>{
    const f=byId.get(change?.id), assignments=[];
    if(!f || Array.isArray(change) || Object.keys(change).some(k=>!fields.includes(k)))throw Error('Match-ID oder Feld ungültig.');
    if(own(change,'starts_at')||own(change,'session_order')){
      if(typeof change.starts_at!=='string' || !/^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(change.starts_at) ||
         !Number.isFinite(Date.parse(change.starts_at)) || new Date(change.starts_at).toISOString()!==change.starts_at.replace('Z','.000Z') ||
         !Number.isInteger(change.session_order)||change.session_order<1||change.session_order>4)throw Error('Session-Start (UTC) und Position 1–4 angeben.');
      assignments.push("starts_at='"+change.starts_at+"'","session_order="+change.session_order);
    }
    if(own(change,'home_score')||own(change,'away_score')){
      const a=change.home_score,b=change.away_score,n=f.sets_to_win;
      if(![a,b].every(v=>Number.isInteger(v)&&v>=0&&v<=n)||a===b||Math.max(a,b)!==n)throw Error('Ungültiger Satzstand bei Match '+f.id);
      assignments.push('home_score='+a,'away_score='+b);
    }
    if(!assignments.length)throw Error('Keine Änderung.');
    const schedule=own(change,'starts_at');
    const scoring=own(change,'home_score');
    const when=schedule?' and (starts_at is null or starts_at > clock_timestamp())':'';
    const settled=scoring?' and starts_at <= clock_timestamp()':'';
    return '  update public.darts27_matches set '+assignments.join(', ')+' where id='+f.id+when+settled+';\n  if not found then raise exception \'Match '+f.id+': Startzeit oder Status unzulässig.\'; end if;';
  });
  console.log("begin;\ndo $$ begin\n"+statements.join("\n")+"\nend $$;\ncommit;");
}catch(e){console.error(e.message);process.exit(1);}
