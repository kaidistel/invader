const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:320,height:800}}),errors=[],profiles=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.hostname!=='127.0.0.1')return route.abort();
   if(url.pathname!=='/api/split')return route.continue();
   const p=route.request().postDataJSON();profiles.push(p);
   const r={kind:'flight_only',priceStatus:'indicative_flight',flightSource:'WhenToFly',city:'Kairo',country:'EG',destination:'CAI',origin:'DUS',returnAirport:'CGN',openJaw:true,depart:p.start,home:p.end,nights:3,adults:p.adults,pricePerAdult:65,price:65*p.adults,flightPrice:65*p.adults,flightUrl:'https://whentofly.io/book/out',returnFlightUrl:'https://whentofly.io/book/back',outboundDeparture:p.start+'T09:00:00+01:00',outboundArrival:p.start+'T14:00:00+02:00',returnDeparture:p.end+'T08:00:00+02:00',returnArrival:p.end+'T12:00:00+01:00'};
   const {returnAirport,openJaw,returnFlightUrl,...ordinary}=r;
   const messages=[['result',{...r,returnAirport:'BER'}],['result',r],['result',{...r,returnAirport:'DTM'}],['result',{...ordinary,flightUrl:'https://whentofly.io/book/regular'}],['done',{count:3,batchesChecked:3,batchesTotal:3,errors:0}]];
   return route.fulfill({contentType:'application/x-ndjson',body:messages.map(([type,data])=>JSON.stringify({type,data})).join('\n')+'\n'});
  });
  await page.goto(process.env.TEST_BASE_URL||'http://127.0.0.1:8765/');
  await page.locator('#liveDest').selectOption('CAI');
  await page.locator('#profile input[name=airport]').evaluateAll(xs=>xs.forEach(x=>x.checked=['DUS','CGN','DTM'].includes(x.value)));
  await page.locator('#profile input[name=start]').fill('2027-01-08');
  await page.locator('#profile input[name=end]').fill('2027-01-11');
  await page.locator('#flightStart').click();
  const results=page.locator('#splitResults');
  await results.getByRole('heading',{name:'Kairo ab DUS · zurück nach CGN'}).waitFor();
  assert.equal(await results.locator('.flight-only-card').count(),3,'two return airports must not be deduplicated');
  const gabel=results.locator('.flight-only-card').filter({has:page.getByRole('heading',{name:'Kairo ab DUS · zurück nach CGN'})});
  assert.match(await gabel.locator('.flight-row').nth(1).innerText(),/CGN/);
  assert.equal(await gabel.getByRole('link',{name:'Hinflug prüfen ↗'}).getAttribute('href'),'https://whentofly.io/book/out');
  assert.equal(await gabel.getByRole('link',{name:'Rückflug prüfen ↗'}).getAttribute('href'),'https://whentofly.io/book/back');
  assert.equal(await gabel.getByText('Gabelflug · 2 separate Tickets').count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.equal(profiles[0].openJaw,true);
  await page.locator('[name=openJaw]').uncheck();await page.locator('#flightStart').click();
  await results.getByRole('heading',{name:'Kairo ab DUS',exact:true}).waitFor();
  await page.waitForFunction(()=>!document.querySelector('#flightStart').disabled);
  assert.equal(await results.locator('.flight-only-card').count(),1);
  assert.equal(profiles[1].openJaw,false);assert.deepEqual(errors,[]);
  console.log('Mobile: independent return airports, two links, no overflow, normal returns and opt-out passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
