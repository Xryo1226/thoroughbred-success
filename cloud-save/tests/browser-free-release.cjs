'use strict';
// Real Chromium/IDB/Web Locks/UI; ALL external network requests intercepted. Auth and RTDB responses are mocks.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),C=require('../core.js'),fixtures=require('./fixtures.cjs');
const root=path.resolve(__dirname,'../..'),mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8'};
const app=fs.readFileSync(path.join(root,'cloud-save/firebase.js'),'utf8');
const source={...fixtures.fresh(),'ts-trainer-name26':'新端末'},target={...fixtures.fresh(9999),'ts-trainer-name26':'元端末','ts-rank-spark02-uidB':JSON.stringify(fixtures.rank(20))};
const head={revision:7,payload:C.payload(target,'uidB'),updatedAt:100};
const mock=app+'\n'+`
window.__mainChanges=0;
const mkUser=(uid,isAnonymous)=>({uid,isAnonymous,email:isAnonymous?null:'b@example.invalid',getIdToken:async()=> 'isolated-token'});
const main={auth:{currentUser:mkUser('uidA',true)},db:{},c:{ref:(_db,p)=>({toString:()=> 'https://isolation.invalid/'+p})}},bridge={auth:{currentUser:null}};
for(const api of [main,bridge])api.b={signInWithEmailAndPassword:async auth=>{if(api===main)window.__mainChanges++;auth.currentUser=mkUser('uidB',false);return {user:auth.currentUser}},signOut:async auth=>{auth.currentUser=null}};
Object.assign(window.TSCloudFirebase,{connect:async name=>name?bridge:main,head:async()=> (${JSON.stringify(head)})});
window.__actualUid=()=>main.auth.currentUser.uid;
`;
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/')||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res)});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let br;try{
 br=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 async function check(mode){
  const ctx=await br.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});let requests=0,proofs=0,dialogs=0,blocked=[];
  await ctx.addInitScript(data=>{for(const [k,v] of Object.entries(data))localStorage.setItem(k,v)},source);
  await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin===origin){if(u.pathname==='/cloud-save/firebase.js')return route.fulfill({contentType:'application/javascript',body:mock});return route.continue()}
   if(u.origin==='https://isolation.invalid'){requests++;assert.equal(route.request().method(),'GET');assert.equal(u.searchParams.get('auth'),'isolated-token');let status=200,value=null;if(u.pathname.endsWith('/anonymousTransferCheck.json')){proofs++;if(mode==='deny'||mode==='late-deny'&&proofs===2)status=403}
    if(mode==='horse-only'&&u.pathname==='/tsRankSpark02/horseRanks.json')value={record:{ownerUid:'uidA'}};return route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(value)})}
   blocked.push(u.origin);return route.abort();
  });
  const page=await ctx.newPage();page.on('dialog',async d=>{dialogs++;if(mode==='cancel'&&dialogs===2)await d.dismiss();else await d.accept()});
  await page.goto(origin+'/cloud-save.html');await page.getByText('準備完了。端末のデータを変更せずに確認しました。').waitFor();
  await page.locator('#email').fill('b@example.invalid');await page.locator('#pass').fill('test-password');await page.locator('#login').click();
  await page.waitForFunction(()=>!document.getElementById('login').disabled&&document.getElementById('status').textContent!=='処理中… この画面を閉じないでください。');
  const state=await page.evaluate(async()=>{const C=TSCloudCore,V=TSCloudVault,s=await V.readNamespace(localStorage),original=C.capture(localStorage,null,true),current=C.capture(s,window.__actualUid(),true),rows=await V.list();return {uid:window.__actualUid(),changes:window.__mainChanges,original,current,journals:rows.filter(x=>x.kind==='journal').map(x=>JSON.parse(x.body)),status:document.getElementById('status').textContent}});
  assert.deepEqual(state.original,source);assert.equal(blocked.length,0);
  if(mode==='allow'){assert.equal(dialogs,2);assert.equal(proofs,2);assert.equal(state.changes,1);assert.equal(state.uid,'uidB');assert.deepEqual(state.current,target);assert.deepEqual(state.journals[0].before,source)}
  else{assert.equal(state.changes,0);assert.equal(state.uid,'uidA');assert.deepEqual(state.current,source);assert.equal(state.journals.length,0);if(mode==='late-deny')assert.equal(proofs,2)}
  assert.ok(requests>=8);await ctx.close();console.log('PASS browser free anonymous switch '+mode);
 }
 for(const mode of ['allow','cancel','deny','late-deny','horse-only'])await check(mode);
 const ctx=await br.newContext({serviceWorkers:'block'});let external=0;await ctx.route('**/*',r=>{if(new URL(r.request().url()).origin!==origin){external++;return r.abort()}return r.continue()});const page=await ctx.newPage();for(const p of ['beta','spark']){await page.goto(origin+'/national/'+p+'.html');await page.getByRole('heading',{name:'全国対戦は準備中です'}).waitFor();assert.equal(await page.locator('script').count(),0);assert.equal(await page.evaluate(()=>localStorage.length),0)}assert.equal(external,0);await ctx.close();console.log('PASS browser all direct national pages disabled with no network or save mutation');
 }finally{if(br)await br.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
