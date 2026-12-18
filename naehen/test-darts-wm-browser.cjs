const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const seed = require('./darts/fixtures.json');
const ROOT=__dirname;
(async()=>{
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp'};
  const server=http.createServer(async(req,res)=>{
    const u=new URL(req.url,'http://localhost');let name=path.resolve(ROOT,'.'+u.pathname);
    if(!name.startsWith(ROOT+path.sep))return res.writeHead(403).end();
    if(u.pathname.endsWith('/'))name=path.join(name,'index.html');
    try{const file=await fs.readFile(name);res.writeHead(200,{'content-type':mime[path.extname(name)]||'application/octet-stream'});res.end(file);}
    catch{res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined,args:['--no-sandbox']});
    const base='http://127.0.0.1:'+server.address().port;
    const mobile=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    const page=await mobile.newPage();page.setDefaultTimeout(7500);const errors=[];page.on('pageerror',e=>errors.push(String(e)));
    const uid='11111111-1111-4111-8111-111111111111';
    const user={id:uid,aud:'authenticated',role:'authenticated',email:'tester@example.com',user_metadata:{username:'Nähfan'},app_metadata:{},created_at:'2026-01-01'};
    await page.route('https://participants.darts.web.gc.pdcservices.co.uk/**',r=>{
      const id=new URL(r.request().url()).pathname.split('/').pop();
      return r.fulfill({json:{data:{id,attributes:{ranking:id==='146'?53:230,statistics:{careerRecord:[{tournamentCategoryID:'1000',winCount:id==='146'?3:0}]}}}},headers:{'access-control-allow-origin':'*'}});
    });
    await page.route('https://fixtures.darts.web.gc.pdcservices.co.uk/**',r=>{
      const u=new URL(r.request().url()), filter=u.searchParams.getAll('filter');
      if(filter.some(f=>f.startsWith('tournamentID:')))return r.abort();
      const p1={participantID:'146',firstName:'Mensur',lastName:'Suljovic'},p2={participantID:'999',firstName:'Test',lastName:'Opponent'};
      if(u.pathname.endsWith('/timeline'))return r.fulfill({json:{data:{attributes:{fixtureMeta:{participant1Data:{threeDartAverage:95.42,checkoutPercentage:40,score180:4}}}}},headers:{'access-control-allow-origin':'*'}});
      const result=filter.includes('participant1ID:eq:146')&&filter.length===2?[{id:'5555',attributes:{startDate:'2026-12-10',startTime:'18:00:00',status:'Result',participant1ID:'146',participant2ID:'999',winnerParticipantID:'146',participant1:p1,participant2:p2}}]:[];
      return r.fulfill({json:{data:result},headers:{'access-control-allow-origin':'*'}});
    });
    await page.route(/images\.gc\.pdcservices\.co\.uk|cosmodarts\.jp/,r=>r.abort());

    const jwt='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.'+Buffer.from(JSON.stringify({sub:uid,exp:4102444800})).toString('base64url')+'.dummy';
    let nick=null, tips=[], revealQueries=0, boardPoints=0, latest=null;
    await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase\//,r=>r.fulfill({contentType:'text/javascript',path:process.env.SUPABASE_BUNDLE || '/tmp/darts-supa-umd.js'}));
    await page.route(/hcnpgqfkeqxuihhxvnwl\.supabase\.co/,async route=>{
      const req=route.request(), url=new URL(req.url()), method=req.method();
      const send=data=>route.fulfill({status:200,json:data,headers:{'access-control-allow-origin':'*'}});
      if(url.pathname==='/auth/v1/token')return send({user,access_token:jwt,refresh_token:'test-refresh',expires_in:3600,token_type:'bearer'});
      if(url.pathname==='/auth/v1/user')return send(user);
      if(url.pathname==='/auth/v1/logout')return send({});
      if(url.pathname.endsWith('/darts27_matches'))return send(
        url.searchParams.get('select')?.startsWith('id,round_no') ?
          seed.map(m=>({...m,home_score:m.id===latest?.id?latest.home_score:null,away_score:m.id===latest?.id?latest.away_score:null})) : seed
      );
      if(url.pathname.endsWith('/darts27_players')){
        if(method==='POST'||method==='PATCH'){nick=req.postDataJSON().nickname;return send({nickname:nick,identity_label:'Kai'});}
        return send(nick?[{nickname:nick,identity_label:'Kai'}]:[]);
      }
      if(url.pathname.endsWith('/darts27_standings'))return send(
        nick?[{user_id:uid,nickname:nick,points:boardPoints,exact:0,identity_label:'Kai'}]:[]
      );
      if(url.pathname.endsWith('/darts27_tips')){
        if(url.searchParams.get('select')?.includes('player:darts27_players(nickname,identity_label)')){
          revealQueries++;
          assert.equal(url.searchParams.get('match_id'),'in.(36,20,47,45)');
          return send([{match_id:36,home_score:3,away_score:2,player:{nickname:'Nähfan',identity_label:'Kai'}},
            {match_id:36,home_score:1,away_score:3,player:{nickname:'Checkout',identity_label:'Knasti'}},
            {match_id:45,home_score:3,away_score:0,player:{nickname:'Checkout',identity_label:'Knasti'}}]);
        }
        if(method==='POST'){let t=req.postDataJSON();tips=[t];return send(t);}
        if(method==='PATCH'){tips[0]={...tips[0],...req.postDataJSON()};return send(tips[0]);}
        return send(tips);
      }
      throw Error('Unexpected mocked endpoint '+url.pathname);
    });
    await page.clock.setFixedTime(new Date('2026-12-17T12:15:00Z'));
    await page.goto(base+'/darts/');try { await page.getByRole('button',{name:/Tippen: Mensur/}).waitFor(); } catch(e) { console.error(errors, (await page.locator('body').innerText()).slice(0,2000)); throw e; }
    assert.equal(await page.locator('#round').count(),0);
    const second=page.getByRole('region',{name:'2. Runde',exact:true});
    await second.getByRole('button',{name:/Tippen: Jermaine Wattimena.*Ricky Evans/}).waitFor();
    for(const [clock,ids] of [['13:30',['67','78','70','66']],['20:00',['68','69','65','76']]]){
      const session=second.locator('.session').filter({has:page.locator('.session-title strong').filter({hasText:clock})});
      assert.deepEqual(await session.locator('[data-match]').evaluateAll(els=>els.map(e=>e.dataset.match)),ids);
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true);
    if(process.env.DARTS_SCREENSHOT)await page.screenshot({path:process.env.DARTS_SCREENSHOT,fullPage:false});
    await page.getByRole('button',{name:/Details: Mensur/}).click();
    await page.getByText('Voraussichtlicher Anwurf').waitFor();
    await page.getByText(/ca\. Do\./).waitFor();
    await page.getByText('95,42',{exact:true}).waitFor();
    await page.getByText('40%',{exact:true}).waitFor();
    assert.equal(await page.locator('.detail-stats .stat-row').count(),7);
    if(process.env.DARTS_DETAIL_SCREENSHOT)await page.screenshot({path:process.env.DARTS_DETAIL_SCREENSHOT,fullPage:false});
    await page.getByRole('button',{name:'Schließen',exact:true}).click();
    await page.getByRole('button',{name:'Spieler',exact:true}).click();
    await page.getByText('128 von 128 Spielern').waitFor();
    assert.equal(await page.locator('.roster-card').count(),128);
    assert.equal(await page.locator('.roster-card .portrait-tile').count(),128);
    const decoded=await page.locator('.roster-card .portrait-tile').evaluateAll(async tiles=>{
      const urls=new Set(tiles.map(tile=>getComputedStyle(tile).backgroundImage.match(/url\("(.*)"\)/)?.[1]).filter(Boolean));
      await Promise.all([...urls].map(async url=>{const img=new Image();img.src=url;await img.decode();if(img.naturalWidth!==448||img.naturalHeight!==448)throw Error('Incorrect portrait sheet dimensions');}));
      return {unique:[...new Set(tiles.map(tile=>tile.dataset.portrait))].length,files:urls.size};
    });
    assert.deepEqual(decoded,{unique:128,files:8});

    await page.getByRole('searchbox').fill('Schottland');
    assert(await page.locator('.roster-card').count()>0);
    assert(await page.locator('.roster-card').count()<128);
    await page.getByRole('button',{name:'Spielplan',exact:true}).click();
    for(const width of [320,360,390,430]){
      await page.setViewportSize({width,height:730});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true);
      assert((await page.getByRole('button',{name:'Rangliste',exact:true}).boundingBox()).height>=44);
      await page.getByRole('button',{name:/Details: Mensur/}).click();
      assert.equal(await page.locator('#dialog').evaluate(e=>e.scrollWidth<=e.clientWidth),true);
      assert.equal(await page.locator('#dialog').evaluate(e=>e.getBoundingClientRect().width),width);
      await page.getByRole('button',{name:'Schließen',exact:true}).click();
    }
    await page.setViewportSize({width:375,height:812});
    await page.getByRole('button',{name:/Tippen: Mensur/}).click();
    await page.getByLabel('E-Mail').fill(user.email);
    await page.getByLabel('Passwort').fill('test-password');
    await page.getByRole('button',{name:'Mit NÄHEN anmelden'}).click();
    await page.getByLabel('Spitzname').fill('Nähfan');
    await page.getByRole('button',{name:'Profil speichern'}).click();
    await page.getByRole('dialog').getByLabel('Mensur Suljovic',{exact:true}).selectOption('3');
    await page.getByRole('dialog').getByLabel('Stef Kosters',{exact:true}).selectOption('3');
    await page.getByRole('button',{name:'Tipp speichern'}).click();
    await page.getByText('Genau ein Spieler muss 3 Sätze gewinnen.').waitFor();
    await page.getByRole('dialog').getByLabel('Stef Kosters',{exact:true}).selectOption('1');
    await page.getByRole('button',{name:'Tipp speichern'}).click();
    await page.getByText(/Tipp gespeichert: Mensur Suljovic 3:1/).waitFor();
    assert.deepEqual(await page.locator('[data-match="36"] .pick-score').allTextContents(),['3','1']);
    await page.getByRole('button',{name:'Meine Tipps',exact:true}).click();
    await page.locator('[data-match="36"] .pick-score').last().waitFor();
    assert.deepEqual(await page.locator('[data-match="36"] .pick-score').allTextContents(),['3','1']);
    await page.getByRole('button',{name:/Tipp ändern: Mensur/}).click();
    await page.getByRole('dialog').getByLabel('Stef Kosters',{exact:true}).selectOption('2');
    await page.getByRole('button',{name:'Tipp speichern'}).click();
    await page.locator('[data-match="36"] .pick-score').filter({hasText:/^2$/}).waitFor();
    assert.deepEqual(await page.locator('[data-match="36"] .pick-score').allTextContents(),['3','2']);
    await page.getByRole('button',{name:'Rangliste',exact:true}).click();
    await page.getByRole('cell',{name:'Nähfan (Kai)'}).waitFor();
    await page.getByText('Noch kein Spiel gewertet.').waitFor();
    await page.waitForTimeout(100);
    boardPoints=3;
    latest={id:36,home_score:3,away_score:2};
    await page.clock.setFixedTime(new Date('2026-12-17T13:30:01Z'));
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await page.getByText('Letztes gewertetes Spiel').waitFor();
    await page.getByText('Mensur Suljovic 3:2 Stef Kosters',{exact:true}).waitFor();
    await page.locator('.standings tbody').getByRole('cell',{name:'3',exact:true}).waitFor();
    await page.setViewportSize({width:320,height:730});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true);

    await page.clock.setFixedTime(new Date('2026-12-17T12:15:00Z'));
    await page.reload();
    await page.getByRole('button',{name:'Abmelden',exact:true}).waitFor();
    await page.getByRole('button',{name:'Meine Tipps',exact:true}).click();
    await page.locator('[data-match="36"] .pick-score').filter({hasText:/^2$/}).waitFor();
    assert.deepEqual(await page.locator('[data-match="36"] .pick-score').allTextContents(),['3','2']);
    await page.setViewportSize({width:1440,height:1000});
    await page.getByRole('button',{name:'Spielplan',exact:true}).click();
    await page.getByRole('button',{name:/Tipp ändern: Mensur/}).waitFor();
    const afternoon=page.locator('.session').filter({has:page.locator('[data-match="36"]')});
    assert.equal(await afternoon.getByRole('button',{name:/Alle Tipps/}).count(),0);
    assert.equal(revealQueries,0);
    await page.clock.setFixedTime(new Date('2026-12-17T12:30:01Z'));
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await page.setViewportSize({width:320,height:730});
    await afternoon.getByRole('button',{name:/Alle Tipps/}).click();
    const revealDialog=page.getByRole('dialog',{name:/Session-Tipps/});
    await revealDialog.getByText('(Knasti)',{exact:true}).first().waitFor();
    assert.equal(await revealDialog.locator('.session-tip-match').count(),4);
    assert.equal(await revealDialog.getByText('(Kai)',{exact:true}).count(),1);
    assert.equal(await revealDialog.getByText('(Knasti)',{exact:true}).count(),2);
    assert.equal(await revealDialog.getByText('1:3',{exact:true}).count(),1);
    assert.equal(await revealDialog.getByText('Keine Tipps abgegeben.').count(),2);
    assert.equal(await revealDialog.evaluate(e=>e.scrollWidth<=e.clientWidth),true);
    await revealDialog.getByRole('button',{name:'Schließen',exact:true}).click();
    await page.locator('#state').selectOption('closed');
    await afternoon.getByRole('button',{name:/Alle Tipps/}).waitFor();
    await page.locator('#state').selectOption('finished');
    await page.getByText('Christian Kist',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true);
    if(process.env.DARTS_DESKTOP_SCREENSHOT)await page.screenshot({path:process.env.DARTS_DESKTOP_SCREENSHOT,fullPage:false});
    await page.getByRole('button',{name:'Abmelden',exact:true}).click();
    await page.getByRole('button',{name:'Anmelden',exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    console.log('Mobile and desktop: login, profile, submit/edit tips, results, standings and logout passed with mock API');
  } finally {await browser?.close();server.close();}
})().catch(err=>{console.error(err);process.exit(1);});
