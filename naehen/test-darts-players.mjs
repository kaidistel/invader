import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {playerIndex,countryName,estimateThrow,normalizePlayer,photoFor,summarizeForm} from './darts/player-data.mjs';
const seed=JSON.parse(await readFile(new URL('./darts/fixtures.json',import.meta.url)));
const roster=playerIndex(JSON.parse(await readFile(new URL('./darts/players.json',import.meta.url))));
assert.equal(roster.size,128);
const slots=new Set(), sheets=new Set();
for(const p of roster.values()){
 assert(p.tile?.length===2,p.name);
 const slot=p.tile.join(':');assert(!slots.has(slot),p.name);slots.add(slot);
 const url=photoFor(p);assert(url?.startsWith('./art/portraits/'),p.name);
 sheets.add(url);
}
for (const sheet of sheets){
 const file=await readFile(new URL('./darts/'+sheet.slice(2),import.meta.url));
 assert(file.length>1024,sheet);
 assert.equal(file.subarray(8,12).toString(),'WEBP');
}
assert.equal(sheets.size,8);

for(const m of seed.filter(m=>m.round_no===1))for(const name of [m.home_seed,m.away_seed]){
 const p=roster.get(normalizePlayer(name));assert(p,name);assert(countryName(p.country),p.country);assert(photoFor(p),name);
 await access(new URL('./darts/art/flags/'+p.country.toLowerCase()+'.svg',import.meta.url));
}
assert.equal(countryName('GB-ENG'),'England');assert.equal(countryName('GB-SCT'),'Schottland');
const m={starts_at:'2026-12-20T19:00:00Z',round_no:2,sets_to_win:3,session_order:3};
assert.equal(estimateThrow(m,{startDate:'2026-12-20',startTime:'20:48:00',status:'Fixture'}).stamp,'2026-12-20T20:48:00Z');
assert.equal(estimateThrow(m,{startDate:'2026-12-20',startTime:'12:30:00',status:'Fixture'}).stamp,'2026-12-20T20:30:00.000Z');
assert.equal(estimateThrow({...m,starts_at:null},{startDate:'2026-12-20',startTime:'12:30:00'}),null);
const mock=(id,date,time)=>({id,attributes:{participant1ID:'4',participant2ID:'9',winnerParticipantID:'4',startDate:date,startTime:time,status:'Result'}});
assert.deepEqual(summarizeForm([mock('1','2026-12-20','20:49:00'),mock('2','2026-12-20',null),mock('3','2026-12-19',null),mock('3','2026-12-19',null)],'4',Date.parse(m.starts_at)).map(x=>x.id),['3']);
console.log('128 gespeicherte Spielerprofile, Flaggen, Porträts, PDC-Anwurf vs Tippfrist und Statistik-Zeitgrenze geprüft.');
