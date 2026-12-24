'use strict';
// Real browser: name form fits phone, landscape, and tablet; archives remain available.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),C=require('../core.js'),{player}=require('./fixtures.cjs');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),p=path.join(root,u.pathname==='/'?'index.html':u.pathname);if(!p.startsWith(root+'/')||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'application/javascript; charset=utf-8':'application/octet-stream'});fs.createReadStream(p).pipe(res)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let br;try{
 br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const ctx=await br.newContext({serviceWorkers:'block',viewport:{width:393,height:852},isMobile:true,hasTouch:true});
 await ctx.route('**/*',r=>new URL(r.request().url()).origin!==origin?r.abort():r.continue());
 const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>console.error('PAGE ERROR',e.message));
 await p.goto(origin+'/');await p.locator('#boot1061').waitFor();
 // Reuse a genuine 500-horse world, seed only isolated retired-horse fixtures and rights.
 await p.evaluate(({root,horse})=>{const store=TSCloudRuntime.gameStorage(),d=JSON.parse(store.getItem(root));d.archive=Array.from({length:60},(_,i)=>({...horse,name:'テスト馬'+(i+1),retired:true,reason:'引退',runs:12,wins:5,gi:1}));d.wallet110.items.legend=5;store.setItem(root,JSON.stringify(d));store.setItem('ts-trainer-name26','テスト調教師');store.setItem('ts-registration-confirmed28','1');return store.flush()},{root:C.ROOT,horse:player()});
 await p.reload();await p.locator('#boot1061 button').click();await p.locator('#titleScreen').getByRole('button',{name:'はじめから',exact:true}).click();
 await p.locator('#storySkip103').click();const cg=p.getByText('新しいスチルを獲得しました！');if(await cg.isVisible())await p.locator('dialog[open]').getByRole('button',{name:'次へ',exact:true}).click();await p.locator('dialog[open]').getByRole('button',{name:'スキップ',exact:true}).click();
 const form=p.locator('#horseName70');await form.waitFor();assert.equal(await p.locator('#app>section').count(),1);assert.equal(await form.getByRole('button',{name:/歴代育成馬/}).count(),1);
 await form.locator('#name').fill('ミライノテスト');await form.locator('#legendChoice110').check();
 for(const [width,height] of [[320,568],[360,640],[375,667],[393,852],[430,932],[768,1024],[667,375],[844,390],[1280,720]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(80);
  const m=await p.evaluate(()=>{const card=document.querySelector('#horseName70'),app=document.querySelector('#app'),els=[...card.querySelectorAll('button,input')].filter(x=>x.getClientRects().length),rect=el=>{const b=el.getBoundingClientRect();return {top:b.top,bottom:b.bottom,left:b.left,right:b.right,height:b.height,width:b.width}},r=rect(card);return {innerWidth,innerHeight,rootH:document.documentElement.scrollHeight,rootW:document.documentElement.scrollWidth,card:r,app:rect(app),controls:els.map(rect),zoom:getComputedStyle(document.body).zoom,bodyW:document.body.clientWidth}});
  assert.ok(m.rootH<=height+3,JSON.stringify({width,height,m}));assert.ok(m.rootW<=width+3,JSON.stringify(m));assert.ok(m.card.top>=-1&&m.card.bottom<=height+1,JSON.stringify(m));assert.ok(m.controls.every(x=>x.left>=0&&x.right<=width+1&&x.top>=0&&x.bottom<=height+1),JSON.stringify(m));assert.ok(m.controls.filter(x=>x.width>40).every(x=>x.height>=43),JSON.stringify(m));
  assert.equal(await form.locator('#name').inputValue(),'ミライノテスト');assert.equal(await form.locator('#legendChoice110').isChecked(),true);
  console.log('PASS '+width+'x'+height+' card='+Math.round(m.card.height)+'px zoom='+m.zoom);
  if(width===393||width===320||width===844||width===768)await p.screenshot({path:'/tmp/ts70_'+width+'.png'});
 }
 await p.setViewportSize({width:393,height:852});const before=await p.evaluate(()=>JSON.parse(TSCloudRuntime.gameStorage().getItem(TSCloudCore.ROOT)).archive);
 await form.getByRole('button',{name:/歴代育成馬/}).click();await p.locator('dialog[open]').waitFor();assert.match(await p.locator('dialog[open]').innerText(),/歴代育成馬 60頭/);await p.locator('dialog[open]').getByRole('button',{name:/テスト馬1/}).first().click();await p.locator('dialog[open].archive49').waitFor();await p.locator('dialog[open]').getByRole('button',{name:'戻る',exact:true}).click();await p.locator('dialog[open]').waitFor();assert.match(await p.locator('dialog[open]').innerText(),/歴代育成馬 60頭/);await p.locator('dialog[open]').getByRole('button',{name:'馬名入力へ戻る'}).click();assert.equal(await p.locator('dialog[open]').count(),0);assert.equal(await form.locator('#name').inputValue(),'ミライノテスト');assert.equal(await form.locator('#legendChoice110').isChecked(),true);
 const after=await p.evaluate(()=>JSON.parse(TSCloudRuntime.gameStorage().getItem(TSCloudCore.ROOT)).archive);assert.deepEqual(after,before);console.log('PASS 60 archives preserved and reachable; returning retains draft');
 await form.getByRole('button',{name:'育成開始',exact:true}).click();await p.locator('#horseName70').waitFor({state:'detached'});await p.evaluate(()=>TSCloudRuntime.flush());const state=await p.evaluate(()=>JSON.parse(TSCloudRuntime.gameStorage().getItem(TSCloudCore.ROOT)));assert.equal(state.s.name,'ミライノテスト');assert.equal(state.wallet110.items.legend,4);assert.equal(state.archive.length,60);console.log('PASS horse starts, right consumed exactly once, archive preserved');
 await ctx.close();
 }finally{await br?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
