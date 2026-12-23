/* Uses the same named Firebase app as the game, preserving the existing UID. */
(function(root){'use strict';
const C=root.TSCloudCore;
const base='https://www.gstatic.com/firebasejs/13.5.0/';
const cfg={apiKey:'AIzaSyDxC0AeZy-Xr6Bt5EACOXyKCt3FVn5mDXg',authDomain:'thoroughbred-success.firebaseapp.com',projectId:'thoroughbred-success',appId:'1:134056285048:web:cdc0f90116e27a99262e8d',databaseURL:'https://thoroughbred-success-default-rtdb.asia-southeast1.firebasedatabase.app/'};
let modules;
async function connect(name='friend25',temporary=false){if(!modules)modules=Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-database.js')]).catch(e=>{modules=null;throw e});
 const [a,b,c]=await modules,app=a.getApps().find(x=>x.name===name)||a.initializeApp(cfg,name),auth=b.getAuth(app);await auth.authStateReady();if(temporary)await b.setPersistence(auth,b.inMemoryPersistence);const db=c.getDatabase(app);return {a,b,c,app,auth,db};
}
async function rankProgress(f){const fn=await import(base+'firebase-functions.js'),uid=mainUid(f);if(!uid)throw Error('認証未確認');const result=await fn.httpsCallable(fn.getFunctions(f.app,'asia-northeast1'),'tsRank67',{timeout:10000})({protocol:5,op:'HasProgress'});if(mainUid(f)!==uid||typeof result.data?.result!=='boolean')throw Error('全国戦の記録を確認できません。');return result.data.result}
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
root.TSCloudFirebase={rankProgress,connect,mainUid,signed,connected,head,revision,write,upgrade};
})(globalThis);
