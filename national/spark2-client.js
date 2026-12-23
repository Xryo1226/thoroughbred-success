(()=>{'use strict';
window.TSCloudRankClientVersion=4;
const $=id=>document.getElementById(id),S=window.TSSparkCore,E=window.TSSparkEngine,
 cfg={apiKey:'AIzaSyDxC0AeZy-Xr6Bt5EACOXyKCt3FVn5mDXg',authDomain:'thoroughbred-success.firebaseapp.com',projectId:'thoroughbred-success',appId:'1:134056285048:web:cdc0f90116e27a99262e8d',databaseURL:'https://thoroughbred-success-default-rtdb.asia-southeast1.firebasedatabase.app/'};
let uid='',trainerName='',service=null,connected=false,offset=0,offsetReady=false,initPromise=null,opened=false;
const MAIN_NAME='ts-trainer-name26',TEST_NAME='ts-rank-spark-name';
function validName(v,min=2){return typeof v==='string'&&v.trim().length>=min&&v.trim().length<=12&&!/[\x00-\x1f\x7f]/.test(v)?v.trim():''}
function readName(storage,key){try{return storage.getItem(key)||''}catch{return ''}}
async function resolveName(storage,fetchProfile){
 const local=validName(readName(storage,MAIN_NAME));if(local)return local;
 // The existing account profile precedes a stale, separate test nickname.
 try{const saved=validName(await fetchProfile());if(saved)return saved}catch{}
 return validName(readName(storage,TEST_NAME),1);
}
function openWithName(n,manual=false){
 if(opened)return;trainerName=n;$('name').value=n;
 try{tsRankStorage.setItem(TEST_NAME,n);if(manual&&!validName(readName(tsRankStorage,MAIN_NAME))){tsRankStorage.setItem(MAIN_NAME,n);tsRankStorage.setItem('ts-registration-confirmed28','1')}}catch{}
 const open=()=>{if(opened)return;window.tsRankLoading(true);window.tsRankOpen();opened=true};
 if(typeof window.tsRankOpen==='function')open();else document.addEventListener('DOMContentLoaded',open,{once:true});
}
window.tsRankLoading=show=>{$('loadingScreen').hidden=!show};
function message(t,e=false){$('status').textContent=t;$('status').classList.toggle('err',e)}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Math.floor(Number(v)||0)));
const combos=h=>Object.fromEntries(Object.entries(h?.combos||h?.peakSnapshot?.combos||{}).filter(([k,v])=>/^(?:[0-9]|[1-3][0-9])$/.test(k)&&Number.isFinite(Number(v))).map(([k,v])=>[k,clamp(v,0,100)]));
function source(){
 const fixtures=['C3','C2'].flatMap(c=>[0,1,2].map(i=>({id:'test'+c+'_'+i,class:c,snapshot:{name:'テスト'+c+'-'+(i+1)+' '+trainerName.slice(0,10),stats:i?[82,76,82,76,74,76]:[78,72,78,72,70,72],dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:['末脚○'],combos:{}}})));
 let archive=[];try{const d=JSON.parse(tsRankStorage.getItem('thoroughbred-success-1')||'null');if(Array.isArray(d?.archive))archive=d.archive}catch{}
 const seen=new Set(),out=[];for(let i=archive.length-1;i>=0&&out.length<200;i--){
 const h=archive[i],p=h?.peakSnapshot||{},stats=p.stats||h?.best||h?.stats;
 if(!h||typeof h.name!=='string'||!h.name.trim()||!Array.isArray(stats)||stats.length!==6)continue;
 const id='horse'+S.hash32(String(h.owner112||h.name+'|'+i)).toString(36);if(seen.has(id))continue;seen.add(id);
 const level=h.surface==='万能'?4:clamp(h.surfaceAdapt45,0,4),surfaceAdapt45=Math.min(4,level+clamp(h.surfaceBoost472,0,4)),sf=surfaceAdapt45===4?'万能':h.surface||p.surface||'芝';
 const style=E.styles.includes(p.style||h.style)?p.style||h.style:'先行';
 const snapshot={name:h.name.trim().slice(0,40),stats:stats.map((v,j)=>Math.min(150,clamp(v,1,120)+clamp(h.enhance47?.[j],0,150))),dist:clamp(Number(p.dist||h.dist)||2000,800,4000),surface:['芝','ダート','万能'].includes(sf)?sf:'芝',surfaceAdapt45,style,adapt:Math.min(10,Math.max(clamp(h.adapt,0,10),clamp(p.adapt,0,10))+clamp(h.adaptBoost472,0,10)),mastery:clamp(p.mastery||h.mastery,0,100),skills:[...new Set((Array.isArray(h.skills)?h.skills:Array.isArray(p.skills)?p.skills:[]).filter(k=>E.allowedSkills.includes(k)))].slice(0,64),combos:combos(h)};
 out.push({id,class:'C3',snapshot});
 }return [...out,...fixtures];
}
// Protect the standalone race page against concurrent save migration.
let tsCloudLockPromise,tsRankStorage=null;
function tsCloudRaceLock(){
 if(tsCloudLockPromise)return tsCloudLockPromise;
 if(window.parent!==window){try{const rt=window.parent.TSCloudRuntime;if(rt?.apiVersion!==4)throw Error('ゲーム本体の更新が必要です。');tsRankStorage=rt.gameStorage();return Promise.resolve()}catch(e){return Promise.reject(e)}}
 if(!navigator.locks)return Promise.reject(Error('安全な保存用の排他機能が利用できません。'));
 tsCloudLockPromise=new Promise((resolve,reject)=>{
  navigator.locks.request('ts-cloud-game1',{mode:'exclusive',ifAvailable:true},async lock=>{
   if(!lock)throw Error('別のTS競馬画面が開いています。閉じてから再試行してください。');
   await import('../cloud-save/core.js?v=4');await import('../cloud-save/vault.js?v=4');
   const C=window.TSCloudCore,V=window.TSCloudVault;
   if(C?.apiVersion!==4||V?.apiVersion!==4||!window.localStorage.getItem(C.ACTIVE))throw Error('ゲーム本体を開いて初回バックアップを完了してください。');
   const store=await V.ensureNamespace(window.localStorage);let live=true;tsRankStorage=Object.assign(Object.create(store),{setItem(k,v){if(!live||store.getItem(C.JOURNAL))throw Error('保存保護停止');store.setItem(k,v)},removeItem(k){if(!live||store.getItem(C.JOURNAL))throw Error('保存保護停止');store.removeItem(k)}});
   if(tsRankStorage.getItem(C.JOURNAL))throw Error('先にセーブ管理でデータ移行を復旧してください。');
   let release;const hold=new Promise(r=>release=r);window.addEventListener('pagehide',()=>{live=false;release()},{once:true});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});resolve();await hold;
  }).catch(e=>{tsCloudLockPromise=null;reject(e)});
 });return tsCloudLockPromise;
}
async function setup(){
 await tsCloudRaceLock();
 const base='https://www.gstatic.com/firebasejs/13.5.0/',[a,b,c]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-database.js')]);
 // Reuse the existing game's anonymous-auth app name on the same origin.
 const app=a.getApps().find(x=>x.name==='friend25')||a.initializeApp(cfg,'friend25'),auth=b.getAuth(app);
 await auth.authStateReady();uid=(auth.currentUser||(await b.signInAnonymously(auth)).user).uid;
 const db=c.getDatabase(app),ref=p=>c.ref(db,p),now=()=>Date.now()+offset;
 await new Promise((resolve,reject)=>{let timer=setTimeout(()=>reject(Error('接続に時間がかかっています。もう一度お試しください')),12000);function ready(){if(connected&&offsetReady){clearTimeout(timer);resolve()}}
 c.onValue(ref('.info/connected'),s=>{connected=s.val()===true;ready()});c.onValue(ref('.info/serverTimeOffset'),s=>{if(Number.isFinite(s.val())){offset=s.val();offsetReady=true;ready()}})});
 const transport={check(){if(!connected)throw Error('通信が切れています。再接続してください')},get:async p=>(await c.get(ref(p))).val(),set:(p,v)=>c.set(ref(p),v),remove:p=>c.remove(ref(p)),transaction:async(p,fn)=>(await c.runTransaction(ref(p),fn,{applyLocally:false})).committed,timestamp:c.serverTimestamp,top:async(p,k,n)=>(await c.get(c.query(ref(p),c.orderByChild(k),c.limitToLast(n)))).val()};
 const key='ts-rank-spark02-'+uid,storage={get:()=>JSON.parse(tsRankStorage.getItem(key)||'{}'),set:v=>tsRankStorage.setItem(key,JSON.stringify(v))};
 // Read the dedicated test lock to ensure rules are live before making the button available.
 await transport.get(S.PREFIX+'/active/'+uid);
 service=window.TSSparkService.service({uid,db:transport,clock:now,storage,source,trainerName:()=>trainerName});
 const n=await resolveName(tsRankStorage,async()=>(await c.get(ref('profiles26/'+uid+'/name'))).val());
 trainerName=n||'トレーナー';$('horses').textContent=source().length+'頭を選択できます（テスト馬6頭を含む）。';
 message('全国テスト用Firebaseに接続しました');$('retry').hidden=true;
 if(n){$('nameForm').hidden=true;openWithName(n)}else{window.tsRankLoading(false);$('setupCard').hidden=false;$('nameForm').hidden=false;$('go').disabled=false}
}
window.tsRankBetaConnection={mode:'spark',get uid(){return uid},get trainerName(){return trainerName},call:(op,d)=>{if(!service)throw Error('Firebase接続を確認してください');return service.call(op,d)}};
function start(){if(initPromise)return;window.tsRankLoading(true);message('接続中…');$('setupCard').hidden=true;$('nameForm').hidden=true;$('go').disabled=true;$('retry').hidden=true;initPromise=setup().catch(e=>{window.tsRankLoading(false);message(/permission|denied/i.test(String(e?.message||e))?'新しい全国戦用ルールが未設定です。運営者がFirebaseルールを追加してください。':String(e?.message||'接続できません'),true);$('setupCard').hidden=false;$('retry').hidden=false}).finally(()=>initPromise=null)}
$('go').onclick=()=>{const n=validName($('name').value);if(!n){message('トレーナー名を2〜12文字で入力してください',true);return}openWithName(n,true)};$('retry').onclick=start;start();
})();
