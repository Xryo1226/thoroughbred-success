/* Uses the same named Firebase app as the game, preserving the existing UID. */
(function(root){'use strict';
const C=root.TSCloudCore;
const base='https://www.gstatic.com/firebasejs/13.5.0/';
const cfg={apiKey:'AIzaSyDxC0AeZy-Xr6Bt5EACOXyKCt3FVn5mDXg',authDomain:'thoroughbred-success.firebaseapp.com',projectId:'thoroughbred-success',appId:'1:134056285048:web:cdc0f90116e27a99262e8d',databaseURL:'https://thoroughbred-success-default-rtdb.asia-southeast1.firebasedatabase.app/'};
let modules;
async function connect(name='friend25',temporary=false){if(!modules)modules=Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-database.js')]).catch(e=>{modules=null;throw e});
 const [a,b,c]=await modules,app=a.getApps().find(x=>x.name===name)||a.initializeApp(cfg,name),auth=b.getAuth(app);await auth.authStateReady();if(temporary)await b.setPersistence(auth,b.inMemoryPersistence);const db=c.getDatabase(app);return {a,b,c,app,auth,db};
}
// A fresh, authenticated RTDB read, never a callable or cached permission result.
async function assertEmptyAnonymous(f){
 const user=f.auth.currentUser,uid=user?.uid;
 const denied=()=>Error('現在の匿名IDに記録があるか、安全に確認できません。今のIDを維持して登録してください。');
 const check=()=>{if(!C.validUid(uid)||f.auth.currentUser!==user||!user.isAnonymous)throw denied()};
 check();const controller=new AbortController();let timer;
 const perform=async()=>{
  const token=await user.getIdToken();check();if(typeof token!=='string'||!token||controller.signal.aborted)throw denied();
  const read=async(path,field)=>{
   check();const url=new URL(f.c.ref(f.db,path).toString());
   url.pathname=url.pathname.replace(/\/$/,'')+'.json';url.searchParams.set('auth',token);
   if(field){url.searchParams.set('orderBy',JSON.stringify(field));url.searchParams.set('equalTo',JSON.stringify(uid));url.searchParams.set('limitToFirst','1')}
   const r=await fetch(url,{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
   if(r.status!==200)throw denied();const value=await r.json();check();return value;
  };
  // This deliberately nonexistent path is readable only if the owner has no direct
  // rank/social/cloud records for this UID (including the new server). Not a writable flag.
  const checks=await Promise.all([
   read('tsCloudSave1/'+uid+'/anonymousTransferCheck'),
   read('profiles26/'+uid),read('publicProfiles41/'+uid),
   ...['tsRankSpark01','tsRankSpark02','tsRankAuthority67'].map(p=>read(p+'/horseRanks','ownerUid')),
   ...['from','to'].map(field=>read('friendRequests41',field))
  ]);
  check();const [proof,profile,pub,...records]=checks,object=x=>x&&typeof x==='object'&&!Array.isArray(x);
  if(proof!==null||records.some(x=>x!==null))throw denied();
  if(profile!==null&&(!object(profile)||Object.keys(profile).length!==1||typeof profile.name!=='string'))throw denied();
  const totals=['horses','races','wins','gradedWins','g1Wins','prize'];
  if(pub!==null&&(!object(pub)||Object.keys(pub).some(k=>!['name','totals','updatedAt'].includes(k))||typeof pub.name!=='string'||!object(pub.totals)||Object.keys(pub.totals).length!==totals.length||totals.some(k=>pub.totals[k]!==0)||(Object.hasOwn(pub,'updatedAt')&&!Number.isFinite(pub.updatedAt))))throw denied();
  return true;
 };
 try{return await Promise.race([perform(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(denied())},12000)})])}catch{throw denied()}finally{clearTimeout(timer);controller.abort()}
}
function mainUid(f){return f.auth.currentUser?.uid||null}
function signed(f){const u=f.auth.currentUser;if(!u||u.isAnonymous)throw Error('先にアカウントを登録してください。');return u.uid}
async function connected(f){await new Promise((resolve,reject)=>{let off=()=>{},done=false,t=setTimeout(()=>end(Error('通信を確認できません。端末内データを保持します。')),8000);function end(err){if(done)return;done=true;clearTimeout(t);off();err?reject(err):resolve()}off=f.c.onValue(f.c.ref(f.db,'.info/connected'),s=>{if(s.val()===true)end()},end)})}
const ref=(f,uid,child='')=>f.c.ref(f.db,'tsCloudSave1/'+uid+'/head'+child);
function assertUid(f,uid){if(mainUid(f)!==uid||f.auth.currentUser?.isAnonymous)throw Error('認証先が変更されました。同期を停止します。')}
async function head(f){const uid=signed(f);await connected(f);assertUid(f,uid);const out=C.readHead((await f.c.get(ref(f,uid))).val(),uid);assertUid(f,uid);return out}
async function revision(f){const uid=signed(f);await connected(f);assertUid(f,uid);const r=Number((await f.c.get(ref(f,uid,'/revision'))).val()||0);assertUid(f,uid);return r}
async function write(f,expected,data,{guard=()=>true,quarantine}={}){const uid=signed(f);C.parse(data,uid);const checkGuard=()=>{assertUid(f,uid);if(!guard())throw Error('同期状態が変更されました。')};await connected(f);checkGuard();const r=ref(f,uid);const rawOld=(await f.c.get(r)).val(),old=C.readHead(rawOld,uid);checkGuard();if(old){const before=C.parse(old.payload,uid),target=C.parse(data,uid);C.restorePlan(before,target,uid,uid,{explicitDeletes:C.explicitDeletes(before,target)})}if((old?.revision||0)!==expected)throw Error('クラウド側が更新されています。同期を停止しました。');
 if(old?.previousInvalid){if(!quarantine)throw Error('直前の履歴が不正です。セーブ管理で保護してから更新してください。');await quarantine(old.previousRaw);checkGuard()}
 const expectedOld=JSON.stringify(rawOld);let result=await f.c.runTransaction(r,v=>{if(mainUid(f)!==uid||!guard())return;try{C.readHead(v,uid)}catch{return}if(JSON.stringify(v)!==expectedOld)return;return C.nextHead(v,expected,data,f.c.serverTimestamp())},{applyLocally:false});
 checkGuard();if(!result.committed)throw Error('同時更新を検出しました。自動上書きはしません。');const stored=C.readHead(result.snapshot.val(),uid);
 if(stored.revision!==expected+1||stored.payload!==data)throw Error('保存内容の確認に失敗しました。');const check=await f.c.get(r);checkGuard();if(check.val()?.revision!==stored.revision||check.val()?.payload!==data)throw Error('保存後に別の端末で更新されました。再確認してください。');return stored;
}
async function upgrade(f,email,pass){let u=f.auth.currentUser;if(!u)u=(await f.b.signInAnonymously(f.auth)).user;if(!u.isAnonymous)throw Error('登録済みのアカウントです。');const uid=u.uid;const result=await f.b.linkWithCredential(u,f.b.EmailAuthProvider.credential(email,pass));if(result.user.uid!==uid)throw Error('既存IDの維持を確認できません。');await result.user.getIdToken(true);return result.user}
root.TSCloudFirebase={assertEmptyAnonymous,connect,mainUid,signed,connected,head,revision,write,upgrade};
})(globalThis);
