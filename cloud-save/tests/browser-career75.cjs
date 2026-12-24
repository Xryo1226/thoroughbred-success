'use strict';
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),C=require('../core.js'),F=require('./fixtures.cjs');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),p=path.join(root,u.pathname==='/'?'index.html':u.pathname);if(!p.startsWith(root+'/')||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'application/javascript; charset=utf-8':'application/octet-stream'});fs.createReadStream(p).pipe(res)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let br;try{
 br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const ctx=await br.newContext({serviceWorkers:'block',viewport:{width:393,height:852},isMobile:true,hasTouch:true});
 await ctx.route('**/*',r=>new URL(r.request().url()).origin!==origin?r.abort():r.continue());
 const p=await ctx.newPage();p.setDefaultTimeout(10000);let errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
 await p.goto(origin+'/');await p.locator('#boot1061').waitFor();
 const legacy={...F.player(),stats:[80,81,82,83,84,85],xp:[800,800,800],ready:90,fatigue:0,practice:false};
 const archives=[{...legacy,name:'保存済み名馬',retired:true,reason:'引退',runs:34,wins:23,gi:17,earn:20000,peakSnapshot:{stats:[120,110,116,103,110,109],dist:1600,surface:'芝',style:'先行',adapt:5,mastery:0,skills:[]}}];
 await p.evaluate(({root,legacy,archives})=>{const store=TSCloudRuntime.gameStorage(),d=JSON.parse(store.getItem(root));d.s=legacy;d.archive=archives;d.wallet110.cash=123456;d.wallet110.hg=95;store.setItem(root,JSON.stringify(d));store.setItem('ts-trainer-name26','テスト調教師');store.setItem('ts-registration-confirmed28','1');return store.flush()},{root:C.ROOT,legacy,archives});
 await p.reload();await p.locator('#boot1061 button').click();
 await p.locator('#titleScreen').getByRole('button',{name:/続きから|つづきから/}).click();
 const snap=()=>p.evaluate(()=>JSON.parse(TSCloudRuntime.gameStorage().getItem(TSCloudCore.ROOT)));
 let d=await snap();assert.deepEqual(d.s.stats,legacy.stats);assert.deepEqual(d.s.caps,legacy.caps);assert.deepEqual(d.archive,archives);assert.equal(d.wallet110.cash,123456);assert.equal(d.wallet110.hg,95);console.log('PASS legacy current horse and archived peak stats, wallet preserved');
 assert.match(await p.locator('[data-training71="0"]').innerText(),/速度重視/);assert.doesNotMatch(await p.locator('.training').innerText(),/経験 約|約\d+pt/);
 await p.evaluate(()=>{tab=2;render()});
 // rank 1-9: just 8; all tiers subsequently unlock without changing jockey identities.
 for(const [rank,prize,count] of [[1,20000,8],[10,50000,16],[30,500000,24],[50,1500000,32],[70,3500000,38],[100,10000000,40]]){
  const info=await p.evaluate(({prize})=>{wallet110.careerPrize46=prize;render();return {level:trainerLevel75(),count:$('jockey').options.length,selected:$('jockey').value,allowed:available196(jockey196(+$('jockey').value))}},{prize});
  assert.equal(info.count,count,JSON.stringify(info));assert.equal(info.allowed,true);if(rank!==1)assert.equal(info.level,rank);
 }
 await p.evaluate(()=>{wallet110.careerPrize46=20000;s.kick75='auto';render()});
 const kick=p.locator('#kick75');assert.equal(await kick.inputValue(),'auto');await p.evaluate(()=>{$('kick75').value='early';$('kick75').dispatchEvent(new Event('change',{bubbles:true}));render()});assert.equal(await kick.inputValue(),'early');
 await p.locator('#jockey + button').click();await p.locator('#fitPicker475').waitFor();assert.equal(await p.locator('#fitPicker475 .fitOption475').count(),8);assert.match(await p.locator('#fitPicker475').innerText(),/新人/);await p.locator('#fitPicker475 .fitClose475').click();
 await p.screenshot({path:'/tmp/ts75-career.png'});console.log('PASS race selector, 6 trainer tiers and persistent separate kick selection');
 await p.evaluate(()=>{s.age=2;s.earn=0;s.w=21;s.history=[];s.stats=[82,75,75,75,75,75];s.income=0;s.energy=100;s.health=100;s.ready=100;s.fatigue=0;s.event=null;s.injury=0;selected=0;entries=null;for(let w=21;w<=48;w++){s.w=w;if(races().length)break}render()});
 await p.locator('#racebox button[onclick="confirmRun()"]').click();await p.locator('#goRace').waitFor();assert.match(await p.locator('dialog[open]').innerText(),/仕掛け：早仕掛け/);
 await p.locator('#goRace').click();await p.locator('[data-speed="0"]').waitFor();await p.locator('[data-speed="0"]').click();await p.locator('#closeResult').waitFor({timeout:25000});
 d=await snap();assert.equal(d.s.history[0].kick75,'early');assert.equal(d.s.history.length,1);assert.deepEqual(d.archive,archives);await p.locator('#closeResult').click();
 console.log('PASS actual career race recorded selected kick and kept archive');
 // Exercise new-horse creation, persistence, draft pricing and caps against real runtime serialization.
 await p.evaluate(()=>{document.querySelectorAll('dialog').forEach(x=>x.remove());busy=false;s=null;tab=0;render();$('name').value='新育成馬';oldStart()});
 d=await snap();assert.equal(d.s.balance75,true);assert.ok(d.s.caps.some(v=>v!==120));const caps=d.s.caps;const hp=d.s.stats;
 await p.evaluate(()=>TSCloudRuntime.flush());await p.reload();await p.locator('#boot1061 button').click();await p.locator('#titleScreen').getByRole('button',{name:/続きから|つづきから/}).click();
 d=await snap();assert.deepEqual(d.s.caps,caps);assert.deepEqual(d.s.stats,hp);assert.deepEqual(d.archive,archives);
 const draft=await p.evaluate(()=>{s.xp=[10000,10000,10000];s.stats[0]=limit(0)-1;tab=1;draft197=null;render();const cost=cost198(s.stats[0]),oldXP=s.xp[0];change197(0,1);const a=calc197();change197(0,1);const b=calc197();commit197();render();return {cost,oldXP,xp:s.xp[0],before:a.stats[0],after:b.stats[0],cap:limit(0),stat:s.stats[0]}});
 assert.equal(draft.xp,draft.oldXP-draft.cost);assert.equal(draft.stat,draft.cap);assert.equal(draft.before,draft.after);
 const valid=await p.evaluate(()=>{let store=TSCloudRuntime.gameStorage();return !!TSCloudCore.payload(TSCloudCore.capture(store,'uid_test75'),'uid_test75')});assert.equal(valid,true);
 console.log('PASS new caps persisted after reload, draft cannot exceed caps, cloud payload accepted');
 assert.deepEqual(errors,[]);await ctx.close();
 }finally{await br?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
