(()=>{'use strict';
window.TSCloudRankClientVersion=5;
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
async function setup(){
 // v1.10.67 Spark-only release: deferred until the server rollout is separately approved.
 throw Error('全国対戦は現在準備中です。既存成績は保護しています。');

 await tsCloudRaceLock();
 const base='https://www.gstatic.com/firebasejs/13.5.0/',[a,b,c,fn]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-database.js'),import(base+'firebase-functions.js')]);
 // Reuse the existing game's anonymous-auth app name on the same origin.
 const app=a.getApps().find(x=>x.name==='friend25')||a.initializeApp(cfg,'friend25'),auth=b.getAuth(app);
 await auth.authStateReady();uid=(auth.currentUser||(await b.signInAnonymously(auth)).user).uid;
 const db=c.getDatabase(app),ref=p=>c.ref(db,p),now=()=>Date.now()+offset;
 await new Promise((resolve,reject)=>{let timer=setTimeout(()=>reject(Error('接続に時間がかかっています。もう一度お試しください')),12000);function ready(){if(connected&&offsetReady){clearTimeout(timer);resolve()}}
 c.onValue(ref('.info/connected'),s=>{connected=s.val()===true;ready()});c.onValue(ref('.info/serverTimeOffset'),s=>{if(Number.isFinite(s.val())){offset=s.val();offsetReady=true;ready()}})});
 // Never use old browser-written rankings. All new race operations are authenticated RPCs.
 const readProfile=async()=>(await c.get(ref('profiles26/'+uid+'/name'))).val();
 const n=await resolveName(tsRankStorage,readProfile);
 trainerName=n||'トレーナー';
 const oldKey='ts-rank-spark02-'+uid,old=JSON.parse(tsRankStorage.getItem(oldKey)||'null');
 const legacyProgress=!!old&&(!!old.trainer?.runs||!!old.trainer?.tp||Object.keys(old.ratings||{}).length>0||!!old.settled?.length||!!old.pending?.length||!!old.last);
 const invoke=fn.httpsCallable(fn.getFunctions(app,'asia-northeast1'),'tsRank67',{timeout:60000});
 let generation=null;
 const call=async(op,choice={})=>{if(auth.currentUser?.uid!==uid)throw Error('認証先が変更されました。');const response=(await invoke({protocol:5,op,generation,choice,source:source(),trainerName,legacyProgress})).data;if(auth.currentUser?.uid!==uid||!Number.isSafeInteger(response?.generation)||generation!==null&&response.generation!==generation)throw Error('ランキングの認証・更新世代が変更されました。再接続してください。');generation=response.generation;return response.result};
 // No fallback to client-written scores when the trusted backend is unavailable.
 await call('State');service={call};
 $('horses').textContent=source().length+'頭を選択できます（テスト馬6頭を含む）。';
 message('保護された全国戦サーバーに接続しました');$('retry').hidden=true;
 if(n){$('nameForm').hidden=true;openWithName(n)}else{window.tsRankLoading(false);$('setupCard').hidden=false;$('nameForm').hidden=false;$('go').disabled=false}
}
window.tsRankBetaConnection={mode:'spark',get uid(){return uid},get trainerName(){return trainerName},call:(op,d)=>{if(!service)throw Error('Firebase接続を確認してください');return service.call(op,d)}};
function start(){if(initPromise)return;window.tsRankLoading(true);message('接続中…');$('setupCard').hidden=true;$('nameForm').hidden=true;$('go').disabled=true;$('retry').hidden=true;initPromise=setup().catch(e=>{window.tsRankLoading(false);message(/permission|denied/i.test(String(e?.message||e))?'新しい全国戦用ルールが未設定です。運営者がFirebaseルールを追加してください。':String(e?.message||'接続できません'),true);$('setupCard').hidden=false;$('retry').hidden=false}).finally(()=>initPromise=null)}
$('go').onclick=()=>{const n=validName($('name').value);if(!n){message('トレーナー名を2〜12文字で入力してください',true);return}openWithName(n,true)};$('retry').onclick=start;start();
})();
