/* Invitation-only test client. No writes to local saves or direct Firestore access. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),q=new URLSearchParams(location.search),
 local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&q.get('betaPreview')==='1';
const cfg={apiKey:'AIzaSyDxC0AeZy-Xr6Bt5EACOXyKCt3FVn5mDXg',authDomain:'thoroughbred-success.firebaseapp.com',projectId:'thoroughbred-success',appId:'1:134056285048:web:cdc0f90116e27a99262e8d'};
let client=null,uid='',trainerName='',status=null,busy=false,pending=null;
function message(text,error=false){let e=$('betaStatus');e.textContent=text;e.classList.toggle('beta-error',error)}
// Protect the standalone race page against concurrent save migration.
let tsCloudLockPromise,tsRankStorage=null;
function tsCloudRaceLock(){
 if(tsCloudLockPromise)return tsCloudLockPromise;
 if(window.parent!==window){try{const rt=window.parent.TSCloudRuntime;if(rt?.apiVersion!==5)throw Error('ゲーム本体の更新が必要です。');tsRankStorage=rt.gameStorage();return Promise.resolve()}catch(e){return Promise.reject(e)}}
 if(!navigator.locks)return Promise.reject(Error('安全な保存用の排他機能が利用できません。'));
 tsCloudLockPromise=new Promise((resolve,reject)=>{
  navigator.locks.request('ts-cloud-game1',{mode:'exclusive',ifAvailable:true},async lock=>{
   if(!lock)throw Error('別のTS競馬画面が開いています。閉じてから再試行してください。');
   await import('../cloud-save/core.js?v=5');await import('../cloud-save/vault.js?v=5');
   const C=window.TSCloudCore,V=window.TSCloudVault;
   if(C?.apiVersion!==5||V?.apiVersion!==5||!window.localStorage.getItem(C.ACTIVE))throw Error('ゲーム本体を開いて初回バックアップを完了してください。');
   const store=await V.ensureNamespace(window.localStorage);let live=true;tsRankStorage=Object.assign(Object.create(store),{setItem(k,v){if(!live||store.getItem(C.JOURNAL))throw Error('保存保護停止');store.setItem(k,v)},removeItem(k){if(!live||store.getItem(C.JOURNAL))throw Error('保存保護停止');store.removeItem(k)}});
   if(tsRankStorage.getItem(C.JOURNAL))throw Error('先にセーブ管理でデータ移行を復旧してください。');
   let release;const hold=new Promise(r=>release=r);window.addEventListener('pagehide',()=>{live=false;release()},{once:true});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});resolve();await hold;
  }).catch(e=>{tsCloudLockPromise=null;reject(e)});
 });return tsCloudLockPromise;
}
async function init(){
 // v1.10.67 Spark-only release: deferred until the server rollout is separately approved.
 throw Error('全国対戦は現在準備中です。既存成績は保護しています。');

 await tsCloudRaceLock();
 if(client)return;
 if(local){uid=q.get('rankDevUid')||'u0';client=async(op,data)=>{const r=await fetch('/__tsrank_beta_dev',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid,op,data})});const j=await r.json();if(!r.ok)throw Error(j.error||'通信エラー');return j};return}
 const base='https://www.gstatic.com/firebasejs/13.5.0/';
 const [a,b,f]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-functions.js')]);
 const app=a.getApps().find(x=>x.name==='ts-rank-beta')||a.initializeApp(cfg,'ts-rank-beta');
 const auth=b.getAuth(app);await auth.authStateReady();uid=(auth.currentUser||(await b.signInAnonymously(auth)).user).uid;
 const select=f.httpsCallable(f.getFunctions(app,'asia-northeast1'),'tsRankBeta',{timeout:50000});
 client=(op,data)=>select({op,data}).then(x=>x.data);
}
async function call(op,data={}){await init();return client(op,data)}
window.tsRankBetaConnection={call,get uid(){return uid},get trainerName(){return trainerName}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Math.floor(Number(v)||0)));
function snapshot(h){
 const p=h.peakSnapshot||{},stats=p.stats||h.best||h.stats;
 if(!Array.isArray(stats)||stats.length!==6||typeof h.name!=='string'||!h.name.trim())return null;
 const adapted=h.surface==='万能'?4:clamp(h.surfaceAdapt45,0,4),surfaceAdapt45=Math.min(4,adapted+clamp(h.surfaceBoost472,0,4-adapted)),
 surface=surfaceAdapt45===4?'万能':h.surface||p.surface||'芝',adapt=Math.min(10,Math.max(clamp(h.adapt,0,10),clamp(p.adapt,0,10))+clamp(h.adaptBoost472,0,10));
 const style=['逃げ','先行','差し','追込'].includes(p.style||h.style)?p.style||h.style:'先行';
 return {name:h.name.trim().slice(0,40),stats:stats.map((v,i)=>Math.min(150,clamp(v,1,120)+clamp(h.enhance47?.[i],0,150))),dist:clamp(Number(p.dist||h.dist)||2000,800,4000),surface:['芝','ダート','万能'].includes(surface)?surface:'芝',surfaceAdapt45,style,adapt,mastery:clamp(p.mastery||h.mastery,0,100),skills:[...new Set((Array.isArray(h.skills)?h.skills:Array.isArray(p.skills)?p.skills:[]).filter(x=>typeof x==='string'))].slice(0,64),combos:{}};
}
function archive(){try{const d=JSON.parse(tsRankStorage.getItem('thoroughbred-success-1')||'null');return (Array.isArray(d?.archive)?d.archive:[]).map(snapshot).filter(Boolean)}catch{return []}}
let own=[];
function showArchive(){
 own=archive();const select=$('betaHorse');select.replaceChildren();
 for(let i=own.length-1;i>=0;i--){const h=own[i],o=document.createElement('option');o.value=String(i);o.textContent=h.name+' / '+h.surface+' '+h.dist+'m';select.append(o)}
 $('betaArchive').hidden=!status?.registered;$('betaImport').disabled=busy||!own.length||status.imports>=3;
 $('betaArchiveInfo').textContent=!own.length?'この端末には持ち込める殿堂馬がありません。テスト用馬で出走できます。':(status.imports||0)+' / 3 頭登録済み';
}
async function refresh(){
 status=await call('Status');$('betaEnroll').hidden=!status.open||status.registered;$('betaReady').hidden=!status.open||!status.registered;$('betaArchive').hidden=!status.open||!status.registered;
 if(!status.open){message('テストサーバーは現在停止中です。運営者からの案内をお待ちください。');return}
 const until=new Date(status.expiresAt).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 if(status.registered){trainerName=status.trainerName;$('betaWho').textContent=trainerName+' さん';showArchive()}
 message('テスト期間：'+until+'まで ／ 参加登録 '+status.memberCount+' / '+status.maxUsers+'名');
}
async function run(fn){if(busy)return;busy=true;document.querySelectorAll('.beta-btn').forEach(e=>e.disabled=true);try{await fn()}catch(e){message(e.message||'通信に接続できませんでした',true)}finally{busy=false;document.querySelectorAll('.beta-btn').forEach(e=>e.disabled=false);if(status?.registered)showArchive()}}
$('betaForm').addEventListener('submit',e=>{e.preventDefault();run(async()=>{await call('Enroll',{code:$('betaCode').value.trim(),trainerName:$('betaName').value.trim()});$('betaCode').value='';await refresh()})});
$('betaRace').onclick=()=>window.tsRankOpen();
$('betaImport').onclick=()=>run(async()=>{
 const h=own[Number($('betaHorse').value)];if(!h)return;
 const key=JSON.stringify(h),id=pending?.key===key?pending.id:crypto.randomUUID().replaceAll('-','');pending={key,id};
 await call('Import',{snapshot:h,requestId:id});pending=null;await refresh();message(h.name+' をテスト全国戦に登録しました。');
});
init().then(refresh).catch(e=>message('テストサーバーに接続できません。Firebase設定・デプロイ後に再読み込みしてください。',true));
})();
