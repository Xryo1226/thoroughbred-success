'use strict';
// Real browser: UI selection, tutorial exit, single-commit training, and unchanged batch actions.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),C=require('../core.js');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),p=path.join(root,u.pathname==='/'?'index.html':u.pathname);if(!p.startsWith(root+'/')||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'application/javascript; charset=utf-8':'application/octet-stream'});fs.createReadStream(p).pipe(res)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let br;try{
 br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const ctx=await br.newContext({serviceWorkers:'block',viewport:{width:393,height:852},isMobile:true,hasTouch:true});
 await ctx.route('**/*',r=>new URL(r.request().url()).origin!==origin?r.abort():r.continue());
 const p=await ctx.newPage();p.setDefaultTimeout(10000);let errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
 await p.goto(origin+'/');await p.locator('#boot1061').waitFor();
 await p.evaluate(()=>{const store=TSCloudRuntime.gameStorage();store.setItem('ts-trainer-name26','テスト調教師');store.setItem('ts-registration-confirmed28','1');return store.flush()});
 await p.reload();await p.locator('#boot1061 button').click();await p.locator('#titleScreen').getByRole('button',{name:'はじめから',exact:true}).click();
 await p.locator('#storySkip103').click();const cg=p.getByText('新しいスチルを獲得しました！'),play=p.locator('dialog[open]').getByRole('button',{name:'プレイする',exact:true});await cg.or(play).first().waitFor();if(await cg.isVisible())await p.locator('dialog[open]').getByRole('button',{name:'次へ',exact:true}).click();
 await p.locator('dialog[open]').getByRole('button',{name:'プレイする',exact:true}).click();
 const snap=()=>p.evaluate(()=>{const st=JSON.parse(TSCloudRuntime.gameStorage().getItem(TSCloudCore.ROOT));return {h:st.s,archive:st.archive,wallet:st.wallet110}});
 await p.locator('#guideNext').click();await p.locator('.guideHead71').filter({hasText:'2/7'}).waitFor();
 const before=await snap();assert.ok(before.h.practice);assert.equal(await p.locator('#trainingStart71').isDisabled(),true);
 // Exercise the real result presentation with each deterministic outcome, without changing the save.
 await p.evaluate(()=>{document.querySelectorAll('dialog').forEach(d=>d.remove());window.resultSE72=[];const original=sound;sound=function(k){window.resultSE72.push(k);return original(k)}});
 const beforeEffects=await snap();
 for(const [i,outcome,great,expected] of [[0,'調教成功',false,'gain'],[1,'調教失敗',false,'warn'],[2,'調教大成功！',true,'great'],[5,'休養',false,'heal'],[5,'休養完了',false,'heal'],[3,'故障発生',false,'warn']]){
  await p.evaluate(({i,outcome,great})=>{window.resultSE72=[];const token={executing:false};trainingAction71=token;showTraining71(token,i,s,[1,2,3],-10,outcome,great)},{i,outcome,great});
  assert.deepEqual(await p.evaluate(()=>resultSE72),[]);
  await p.locator('#trainingDone71').waitFor();
  assert.deepEqual(await p.evaluate(()=>resultSE72),[expected]);
  await p.locator('#trainingDone71').click();assert.deepEqual(await p.evaluate(()=>resultSE72.filter(k=>k!=='click')),[expected]);
  console.log('PASS result SE '+outcome+' → '+expected+' once, at reveal');
 }
 assert.deepEqual(await snap(),beforeEffects);
 await p.locator('#guideSkip').click();await p.locator('#guideContinue71').click();assert.deepEqual(await snap(),before);console.log('PASS tutorial exit cancellation preserves exact save');
 await p.locator('[data-training71="0"]').click();assert.deepEqual(await snap(),before);
 assert.equal(await p.locator('#trainingStart71').isEnabled(),true);assert.equal(await p.locator('#trainingStart71.guideTarget').count(),1);
 for(const [width,height] of [[320,568],[375,667],[393,852],[430,932],[768,1024],[844,390]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(80);
  const layout=await p.evaluate(()=>{let els=[document.querySelector('#trainingStart71'),document.querySelector('#guideSkip'),document.querySelector('nav'),...document.querySelectorAll('[data-training71]')];return els.map(x=>{let r=x.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}})});
  assert.ok(layout.every(x=>x.left>=-1&&x.right<=width+1&&x.top>=-1&&x.bottom<=height+1),JSON.stringify({width,height,layout}));
  console.log('PASS training/tutor controls fit '+width+'x'+height);
 }
 await p.setViewportSize({width:393,height:852});await p.screenshot({path:'/tmp/ts71-selection.png'});
 await p.evaluate(()=>{window.resultSE72=[]});
 await p.locator('#trainingStart71').click();await p.locator('#trainingPresentation71').waitFor();
 assert.deepEqual(await p.evaluate(()=>resultSE72.filter(k=>['gain','great','warn','heal'].includes(k))),[]);
 assert.equal(await p.locator('#app').evaluate(x=>x.inert),true);
 // Even repeated direct invocations cannot run another week.
 await p.evaluate(()=>{startTraining71();startTraining71()});
 const after=await snap();assert.equal(after.h.w,before.h.w+1);assert.equal(after.h.energy,before.h.energy-23);assert.ok(after.h.xp[0]>before.h.xp[0]);assert.deepEqual(after.archive,before.archive);
 await p.screenshot({path:'/tmp/ts71-motion.png'});
 await p.locator('#trainingDone71').waitFor();assert.deepEqual(await p.evaluate(()=>resultSE72.filter(k=>['gain','great','warn','heal'].includes(k))),[after.h.great105?'great':'gain']);
 await p.screenshot({path:'/tmp/ts71-result.png'});await p.locator('#trainingDone71').click();assert.equal(await p.locator('#app').evaluate(x=>x.inert),false);
 await p.locator('.guideHead71').filter({hasText:'3/7'}).waitFor();await p.locator('.guideTarget').click();await p.locator('.guideHead71').filter({hasText:'4/7'}).waitFor();console.log('PASS select → start → animation → one saved week → ability tutorial');
 await p.locator('#guideSkip').click();await p.locator('#guideEnd71').click();await p.locator('dialog[open]').getByRole('button',{name:'本編の馬を選ぶ'}).click();await p.locator('#horseName70').waitFor();
 await p.locator('#name').fill('テスト育成馬');await p.getByRole('button',{name:'育成開始',exact:true}).click();
 await p.locator('#trainingStart71').waitFor();
 const normal=await snap();assert.equal(normal.h.name,'テスト育成馬');
 for(let i=0;i<6;i++){await p.locator('[data-training71="'+i+'"]').click();assert.equal(await p.locator('[data-training71="'+i+'"]').getAttribute('aria-pressed'),'true');assert.deepEqual(await snap(),normal)}
 assert.equal(await p.locator('#trainingStart71').textContent(),'休養開始');await p.locator('#trainingStart71').click();await p.locator('#trainingDone71').click();
 const rested=await snap();assert.equal(rested.h.w,normal.h.w+1);assert.equal(rested.h.energy,normal.h.energy);console.log('PASS all six choices are non-mutating; rest confirms exactly once');
 await p.locator('[data-training71="4"]').click();await p.locator('#trainingStart71').click();await p.locator('#trainingPresentation71').waitFor();await p.evaluate(()=>TSCloudRuntime.flush());const trained=await snap();assert.equal(trained.h.w,rested.h.w+1);
 await p.reload();await p.locator('#boot1061 button').click();assert.equal((await snap()).h.w,trained.h.w);console.log('PASS refresh during animation preserves completed week');
 // Existing four-week automation still calls the original engine directly.
 await p.locator('#titleScreen').getByRole('button',{name:/続きから|つづきから/}).click();
 await p.evaluate(()=>{Math.random=()=>.5});
 await p.getByRole('button',{name:'4週自動調教',exact:true}).click();await p.locator('#ok18').click();
 const batched=await snap();assert.ok(batched.h.w>trained.h.w&&batched.h.w<=trained.h.w+4);assert.equal(await p.locator('#trainingPresentation71').count(),0);console.log('PASS existing batch auto training runs without manual presentation');
 assert.deepEqual(errors,[]);await ctx.close();
 }finally{await br?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
