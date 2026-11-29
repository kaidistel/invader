const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[],calls=[];page.on('pageerror',e=>errors.push(e.message));
 const endpoint='https://triproulette-two.vercel.app/api/mcp';
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.hostname!=='127.0.0.1')return route.abort();
  if(u.pathname!=='/mcp')return route.continue();
  const request=route.request(),msg=request.postDataJSON(),t=performance.now();
  const record={method:msg.method,tool:msg.params?.name,origin:msg.params?.arguments?.origin,destination:msg.params?.arguments?.destination,start:msg.params?.arguments?.date_from,end:msg.params?.arguments?.date_to};calls.push(record);
  try{
   const headers={'Content-Type':'application/json','Accept':'application/json','Origin':'https://kaidistel.github.io'};
   const incoming=request.headers();for(const k of ['mcp-session-id','mcp-protocol-version'])if(incoming[k])headers[k]=incoming[k];
   const response=await fetch(endpoint,{method:'POST',headers,body:request.postData(),signal:AbortSignal.timeout(30000)});
   record.status=response.status;record.ms=Math.round(performance.now()-t);
   const body=await response.text(),out={'content-type':response.headers.get('content-type')||'application/json'};
   const sid=response.headers.get('mcp-session-id');if(sid)out['mcp-session-id']=sid;
   await route.fulfill({status:response.status,headers:out,body});
  }catch(e){record.error=e.message;try{await route.abort()}catch{}}
 });
 await page.goto('http://127.0.0.1:8765/');
 const start=await page.locator('#profile input[name=start]').inputValue(),end=await page.locator('#profile input[name=end]').inputValue();assert.equal(await page.locator('#profile input[name=airport]:checked').count(),9);assert.equal(await page.locator('#profile input[name=school]').count(),0);
 await page.locator('#liveDest').selectOption('ANY');
 await page.locator('#searchOptions').evaluate(e=>e.open=true);
 await page.locator('#profile input[name=start]').fill(start);await page.locator('#profile input[name=end]').fill(end);
 await page.locator('#profile input[name=min]').fill('3');await page.locator('#profile input[name=max]').fill('4');
 await page.locator('#profile input[name=budget]').fill('350');
 await page.locator('#profile select[name=searchMode]').selectOption('quick');
 await page.locator('#resultView').selectOption('list');
 const t=performance.now();await page.locator('#liveStart').click();
 let first=null,three=null;
 try{
  await page.waitForFunction(()=>Number(document.querySelector('#metricOffers').textContent)>0,{},{timeout:65000});first=Math.round(performance.now()-t);
  try{await page.waitForFunction(()=>Number(document.querySelector('#metricOffers').textContent)>=3,{},{timeout:15000});three=Math.round(performance.now()-t)}catch{}
 }catch{}
 const offers=Number(await page.locator('#metricOffers').innerText()),status=await page.locator('#liveStatus').innerText();
 const visible=await page.locator('.deal-card').count(),roomLabels=await page.locator('.deal-card .room-pill').allTextContents();
 if(await page.locator('#liveStop').isEnabled())await page.locator('#liveStop').click();
 await page.waitForFunction(()=>!document.querySelector('#liveStart').disabled,{},{timeout:10000});
 console.log('LIVE_BROWSER_BENCHMARK '+JSON.stringify({start,end,budget:350,airports:9,first_visible_ms:first,three_visible_ms:three,offers,visible,first_target_met:first!==null&&first<=5000,status,requests:calls,errors}));
 assert.ok(first!==null&&offers>0&&visible>0,'No verified offer visible in live search within 65s');
 assert.equal(errors.length,0,'Browser errors');assert.equal(roomLabels.length,visible);assert.ok(roomLabels.every(x=>!/(dormitory|schlafsaal|mehrbett|bunk bed|shared room)/i.test(x)));
 }finally{await browser.close()}})().catch(e=>{console.error(e.message);process.exitCode=1});
