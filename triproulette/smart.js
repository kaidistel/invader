(function(root){
'use strict';
const cheap=new Set('BUD TIA SOF KRK WAW RIX VNO BEG SKP AGP OPO RAK AGA IST AYT MLA ROM MIL BCN NAP CTA LIS PMI MAD ALC TUN'.split(' '));
const medium=new Set('ATH SVQ CAI HRG SSH DJE TBS EVN PRG VIE PAR LON DUB LCA TFS LPA FNC CPH RBA FEZ CMN'.split(' '));
const far=new Set('NYC BOS YTO BKK DEL CPT NBO DSS DXB AUH MCT DOH JED AMM BAK'.split(' '));
const airports=['DUS','CGN','AMS','EIN','BER','FRA','BRU','HAM','HAJ','DTM','BRE','FMO'];
const ttl=14*86400000, key=(j,p)=>[j.origin,j.target[0],p.adults].join('|');
function priority(j,p,history,now=Date.now()){
 const c=j.target[0],n=(Date.parse(j.w[1])-Date.parse(j.w[0]))/86400000,base=cheap.has(c)?0:medium.has(c)?16:far.has(c)?(p.budget/p.adults<550?65:23):30;
 let s=base+Math.max(0,airports.indexOf(j.origin))*1.5+n*3;const world=root.TripWorldData;if(p.focus&&p.focus!=='all'&&world)s-=world.score(c,p.focus)*.12;const alt=new Set(['CGN','EIN','DTM','BER','HAM']);if(cheap.has(c)&&alt.has(j.origin))s-=4;
 const h=history[key(j,p)];if(h&&now-h.at<ttl&&Number.isFinite(h.price)&&h.price>0){const ratio=h.price/p.budget;s+=Math.max(-30,Math.min(45,(ratio-1)*32));if(h.w===j.w.join('/'))s-=10}
 return s
}
function jobs(p,windows,places,history={},now=Date.now()){
 const dest=p.destination==='ANY'?places:places.filter(x=>x[0]===p.destination),groups=[];
 for(const target of dest){const g=[];for(const origin of p.airport)for(const w of windows)if(origin!==target[0])g.push({origin,target,w});g.sort((a,b)=>priority(a,p,history,now)-priority(b,p,history,now));if(g.length)groups.push(g)}
 // Interleave destinations and avoid exhausting one city before seeing others.
 const all=[],first=groups.map(g=>g[0]).sort((a,b)=>priority(a,p,history,now)-priority(b,p,history,now));const early=first.slice(0,8);all.push(...early);const earlySet=new Set(early.map(j=>j.target[0]));const alternatives=groups.filter(g=>earlySet.has(g[0].target[0])).map(g=>g.slice(1).find(x=>x.origin!==g[0].origin)||g[1]).filter(Boolean).sort((a,b)=>priority(a,p,history,now)-priority(b,p,history,now));all.push(...alternatives.slice(0,4),...first.slice(8));const seen=new Set(all);for(let depth=1;groups.some(g=>g.length>depth);depth++){const round=groups.map(g=>g[depth]).filter(j=>j&&!seen.has(j)).sort((a,b)=>priority(a,p,history,now)-priority(b,p,history,now));all.push(...round)}return all
}
function record(history,j,p,price,now=Date.now()){
 if(!Number.isFinite(price)||price<=0)return;const k=key(j,p),old=history[k];history[k]={price:old&&now-old.at<ttl&&old.w===j.w.join('/')?Math.min(old.price,price):price,w:j.w.join('/'),at:now};
 for(const k of Object.keys(history))if(now-history[k].at>ttl)delete history[k];
 const keys=Object.keys(history).sort((a,b)=>history[b].at-history[a].at);for(const k of keys.slice(300))delete history[k]
}
// Quick mode is a bounded, transparent sampling search, not an exhaustive price guarantee.
function quickPlan(p,all){const enabled=p.destination==='ANY'&&p.searchMode!=='full';if(!enabled)return {enabled:false,limit:all.length,batch:all.length};return {enabled:true,limit:Math.min(36,all.length),batch:Math.min(6,all.length)}}
function quickEnough(p,offers){const rows=offers.filter(o=>o.privateRoom&&Number.isFinite(o.price)&&o.price>0&&o.price<=Number(p.budget));return rows.length>=5&&new Set(rows.map(o=>o.destination)).size>=3}
function quickNext(plan,issued,remaining,p,offers){if(!plan.enabled||!remaining||issued>=plan.limit||quickEnough(p,offers))return 0;return Math.min(plan.batch,remaining,plan.limit-issued)}
// Diversify the first probes without removing any valid route or overriding explicit selections.
function diversify(p,all,history={},now=Date.now()){if(p.destination!=='ANY'||p.searchMode==='full'||all.length<2)return all;const remaining=all.slice(),head=[],usedDest=new Set(),usedOrigin=new Set();while(head.length<Math.min(6,all.length)&&remaining.length){const fresh=remaining.filter(j=>!usedDest.has(j.target[0]));if(!fresh.length)break;const ranked=fresh.slice(0,24).map(j=>({j,score:priority(j,p,history,now)+(usedOrigin.has(j.origin)?12:0)}));let best=ranked.reduce((a,b)=>a.score<=b.score?a:b).j;if(usedOrigin.has(best.origin)){const alternatives=remaining.filter(j=>j.target[0]===best.target[0]&&!usedOrigin.has(j.origin));const alt=alternatives.sort((a,b)=>priority(a,p,history,now)-priority(b,p,history,now))[0];if(alt&&priority(alt,p,history,now)<=priority(best,p,history,now)+10)best=alt}head.push(best);usedDest.add(best.target[0]);usedOrigin.add(best.origin);remaining.splice(remaining.indexOf(best),1)}return [...head,...remaining]}
// Keep the pipeline moving in small increments; never exceed the quick-search cap.
function extendFrontier(plan,issued,checked,backlog,p,offers,limit){if(!plan.enabled||quickEnough(p,offers)||limit>=plan.limit||issued<limit||issued-checked>1||backlog>=3)return limit;return Math.min(plan.limit,limit+Math.min(3,plan.limit-limit))}
function roomOrder(rows,all,budget){const counts=new Map();for(const o of all)if(o.detail||o.detailPromise)counts.set(o.destination,(counts.get(o.destination)||0)+1);return rows.slice().sort((a,b)=>Number((a.summaryPrice??a.price)>budget)-Number((b.summaryPrice??b.price)>budget)||(counts.get(a.destination)||0)-(counts.get(b.destination)||0)||a.price-b.price)}
// A provisional package price is a ranking signal, never proof that a cheaper room cannot exist.
// Keep all deferred candidates for a later explicit/unrestricted pass.
function verificationPlan(p,all,{budgetOnly=true,routeSearchOpen=true}={}){
 const pending=all.filter(o=>o.searchId&&o.hotelId&&!o.detail&&!o.detailPromise&&!o.detailError);
 if(p.destination!=='ANY'||p.searchMode==='full'||!budgetOnly)return {ready:pending,deferred:[]};
 const budget=Number(p.budget),ready=[],deferred=[];
 const hasAlternative=all.some(o=>o.privateRoom&&o.price>budget);
 const activeAlternative=all.some(o=>o.detailPromise&&(o.summaryPrice??o.price)>budget);
 const qualifying=all.some(o=>o.privateRoom&&o.price<=budget);
 const within=pending.filter(o=>(o.summaryPrice??o.price)<=budget);
 const above=pending.filter(o=>(o.summaryPrice??o.price)>budget).sort((a,b)=>(a.summaryPrice??a.price)-(b.summaryPrice??b.price));
 ready.push(...within);
 // At most one above-budget alternative while searching, and only when affordable candidates are absent.
 // After route discovery, inspect up to two near-budget alternatives if there is no verified match.
 const tried=all.filter(o=>(o.summaryPrice??o.price)>budget&&(o.detail||o.detailError||o.detailPromise)).length;
 const allowance=routeSearchOpen?(!within.length&&!qualifying&&!hasAlternative&&!activeAlternative&&tried<2?1:0):(!qualifying?Math.max(0,2-tried):0);
 ready.push(...above.slice(0,allowance));deferred.push(...above.slice(allowance));
 return {ready,deferred}
}
// Spread the first route probes across the flexible calendar, not just the first departure day.
// The full search order and all valid combinations are preserved.
function calendarSpread(p,all,history={},now=Date.now()){
 if(p.destination!=='ANY'||p.searchMode==='full'||all.length<2)return all;
 const min=Date.parse(p.start),max=Date.parse(p.end),span=max-min;
 if(!Number.isFinite(span)||span<10*86400000)return all;
 const pool=new Map();for(const j of all){const k=j.origin+'|'+j.target[0];if(!pool.has(k))pool.set(k,[]);pool.get(k).push(j)}
 const front=all.slice(0,12),rest=all.slice(),out=[],used=new Set();
 const fractions=[0.1,0.42,0.64,0.23,0.78,0.5,0.35,0.86,0.17,0.59,0.72,0.28];
 for(let i=0;i<front.length;i++){const j=front[i],choices=pool.get(j.origin+'|'+j.target[0]),desired=min+span*fractions[i];let best=null,bestScore=Infinity;
 for(const x of choices){if(used.has(x))continue;const day=new Date(x.w[0]+'T00:00:00Z').getUTCDay();const dateDistance=Math.abs(Date.parse(x.w[0])-desired)/86400000;const score=dateDistance+([2,3].includes(day)?-1.5:0)+(Date.parse(x.w[1])-Date.parse(x.w[0]))/86400000*1.5+priority(x,p,history,now)*.05;if(score<bestScore){best=x;bestScore=score}}
 if(best){used.add(best);out.push(best)}}
 return [...out,...rest.filter(j=>!used.has(j))]
}
const S={jobs,record,priority,key,quickPlan,quickEnough,quickNext,diversify,extendFrontier,roomOrder,verificationPlan,calendarSpread};root.TripSmart=S;if(typeof module==='object'&&module.exports)module.exports=S;
})(globalThis);