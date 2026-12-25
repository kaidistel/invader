const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:320,height:800}}),errors=[],profiles=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.hostname==='127.0.0.1')return route.continue();
   if(url.origin!=='https://whentofly.io'||url.pathname!=='/search')return route.abort();
   const q=url.searchParams,p={start:q.get('earliest'),end:q.get('latest'),one:q.has('one_way')};profiles.push(p);
   const leg=(origin,destination,dep,arr,price,id)=>({origin,destination,city:'Cairo',depart_date:dep.slice(0,10),return_date:null,outbound_departure_local:dep,outbound_arrival_local:arr,price,currency:'EUR',price_scope:'per_adult',relaxed:[],book_url:'https://whentofly.io/book/'+id});
   const a=leg('DUS','CAI','2027-01-08T09:00:00+01:00','2027-01-08T14:00:00+02:00',34,'out');
   const b=leg('CAI','CGN','2027-01-11T08:00:00+02:00','2027-01-11T12:00:00+01:00',31,'back');
   const ordinary={...a,price:70,book_url:'https://whentofly.io/book/regular',return_date:'2027-01-11',nights_at_destination:3,return_departure_local:b.outbound_departure_local,return_arrival_local:b.outbound_arrival_local};
   const results=!p.one?[ordinary]:q.get('from').includes('airport:CAI')?[b,{...b,destination:'DTM'},{...b,destination:'BER'}]:[a];
   return route.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({results})});
  });
  await page.goto(process.env.TEST_BASE_URL||'http://127.0.0.1:8765/');
  await page.locator('#liveDest').selectOption('CAI');
  await page.locator('#profile input[name=airport]').evaluateAll(xs=>xs.forEach(x=>x.checked=['DUS','CGN','DTM'].includes(x.value)));
  await page.locator('#profile input[name=start]').fill('2027-01-08');
  await page.locator('#profile input[name=end]').fill('2027-01-11');
  await page.locator('#flightStart').click();
  const results=page.locator('#splitResults');
  await results.getByRole('heading',{name:'Kairo ab DUS · zurück nach CGN'}).waitFor();
  await page.waitForFunction(()=>!document.querySelector('#flightStart').disabled);
  assert.equal(await results.locator('.flight-only-card').count(),3,'two return airports must not be deduplicated');
  const gabel=results.locator('.flight-only-card').filter({has:page.getByRole('heading',{name:'Kairo ab DUS · zurück nach CGN'})});
  assert.match(await gabel.locator('.flight-row').nth(1).innerText(),/CGN/);
  assert.equal(await gabel.getByRole('link',{name:'Hinflug prüfen ↗'}).getAttribute('href'),'https://whentofly.io/book/out');
  assert.equal(await gabel.getByRole('link',{name:'Rückflug prüfen ↗'}).getAttribute('href'),'https://whentofly.io/book/back');
  assert.equal(await gabel.getByText('Gabelflug · 2 separate Tickets').count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.ok(profiles.some(x=>x.one));const reqs=profiles.length;
  await page.locator('[name=openJaw]').uncheck();await page.locator('#flightStart').click();
  await results.getByRole('heading',{name:'Kairo ab DUS',exact:true}).waitFor();
  await page.waitForFunction(()=>!document.querySelector('#flightStart').disabled);
  assert.equal(await results.locator('.flight-only-card').count(),1);
  assert.ok(profiles.slice(reqs).every(x=>!x.one));assert.deepEqual(errors,[]);
  console.log('Mobile: independent return airports, two links, no overflow, normal returns and opt-out passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
