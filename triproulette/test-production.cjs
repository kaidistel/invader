const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[],calls=[];page.on('pageerror',e=>errors.push(e.message));const requests=new Map();
 page.on('request',req=>{if(!req.url().includes('/api/mcp')||req.method()!=='POST')return;try{const m=req.postDataJSON();const row={method:m.method,tool:m.params?.name,origin:m.params?.arguments?.origin,destination:m.params?.arguments?.destination,started:performance.now()};requests.set(req,row);calls.push(row)}catch{}});
 page.on('response',res=>{const row=requests.get(res.request());if(row){row.status=res.status();row.ms=Math.round(performance.now()-row.started)}});page.on('requestfailed',req=>{const row=requests.get(req);if(row)row.error=req.failure()?.errorText});
 await page.goto('https://kaidistel.github.io/invader/triproulette/',{waitUntil:'domcontentloaded'});
 await page.locator('#liveDest').selectOption('ANY');
 const version=await page.locator('script[src*="live.js"]').getAttribute('src');assert.ok(version,'Missing deployed JS');
 const start=new Date(Date.now()+12*86400000).toISOString().slice(0,10),end=new Date(Date.now()+16*86400000).toISOString().slice(0,10);
 await page.locator('#searchOptions').evaluate(e=>e.open=true);await page.locator('#profile input[name=school]').uncheck();
 await page.locator('#profile input[name=start]').fill(start);await page.locator('#profile input[name=end]').fill(end);
 await page.locator('#profile input[name=min]').fill('2');await page.locator('#profile input[name=max]').fill('4');
 await page.locator('#profile input[name=budget]').fill('175');await page.locator('#profile select[name=searchMode]').selectOption('quick');
 await page.locator('#resultView').selectOption('list');
 const t=performance.now();await page.locator('#liveStart').click();
 let first=null,three=null,alternative=null;const samples=[];
 while(performance.now()-t<85000){const n=Number(await page.locator('#metricOffers').innerText());const now=Math.round(performance.now()-t);
 if(n>0&&first===null)first=now;if(n>=3&&three===null)three=now;
 if(alternative===null&&await page.locator('#budgetHint').isVisible())alternative=now;
 samples.push({ms:now,offers:n,status:await page.locator('#liveStatus').innerText(),coverage:await page.locator('#coverage').innerText()});if(await page.locator('#liveStart').isEnabled())break;await page.waitForTimeout(1000)}
 const running=await page.locator('#liveStop').isEnabled();if(running)await page.locator('#liveStop').click();
 console.log('PRODUCTION_USER_BENCHMARK '+JSON.stringify({version,first,three,alternative,budget:175,start,end,airports:await page.locator('#profile input[name=airport]:checked').evaluateAll(xs=>xs.map(x=>x.value)),samples:samples.filter((x,i)=>i%5===0||i===samples.length-1),calls:calls.map(({started,...x})=>x),errors}));
 assert.equal(errors.length,0,'Browser errors');assert.ok(first!==null||alternative!==null,'No verified offer even above budget within 85 seconds');
 }finally{await browser.close()}})().catch(e=>{console.error(e.message);process.exitCode=1});
