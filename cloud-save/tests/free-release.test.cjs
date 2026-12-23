'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),C=require('../core.js'),{mergeFree}=require('../merge-free-rules.cjs');
const script=fs.readFileSync(require.resolve('../firebase.js'),'utf8'),uid='uidA';
const emptyProfile={name:'新規',totals:{horses:0,races:0,wins:0,gradedWins:0,g1Wins:0,prize:0},updatedAt:10};
function harness({rows={},failure,changeAt}={}){
 const user={uid,isAnonymous:true,getIdToken:async()=>'mock-token'},auth={currentUser:user},requests=[];
 const api={auth,db:{},c:{ref:(_db,p)=>({toString:()=> 'https://isolation.invalid/'+p})}};
 const fetch=async(url,opts)=>{assert.equal(url.origin,'https://isolation.invalid');assert.equal(url.searchParams.get('auth'),'mock-token');assert.equal(opts.method,'GET');assert.equal(opts.cache,'no-store');assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');const p=url.pathname.slice(1,-5),field=JSON.parse(url.searchParams.get('orderBy')||'null'),key=field?p+'/'+field:p;requests.push(key);
  if(field){assert.equal(JSON.parse(url.searchParams.get('equalTo')),uid);assert.equal(url.searchParams.get('limitToFirst'),'1')}
  if(key===changeAt)auth.currentUser={...user,uid:'uidB'};
  if(key===failure)throw Error('network failure');
  return {status:rows[key]?.status??200,json:async()=>Object.hasOwn(rows,key)?rows[key].value:null};
 };
 const ctx={TSCloudCore:C,setTimeout,clearTimeout,AbortController,URL,fetch};vm.runInNewContext(script,ctx);
 return {F:ctx.TSCloudFirebase,api,requests,user};
}
test('free anonymous proof uses only read-only fresh RTDB calls and accepts a truly empty/name-only UID',async()=>{const h=harness({rows:{'profiles26/uidA':{value:{name:'新規'}},'publicProfiles41/uidA':{value:emptyProfile}}});assert.equal(await h.F.assertEmptyAnonymous(h.api),true);assert.equal(h.requests.length,7);assert.ok(h.requests.includes('tsCloudSave1/uidA/anonymousTransferCheck'));assert.ok(!h.requests.some(x=>x.includes('tsRankAuthority67')||x.includes('functions')));assert.equal(h.api.auth.currentUser,h.user)});
for(const [name,key,value] of [
 ['horse-only rank', 'tsRankSpark02/horseRanks/ownerUid',{h:{ownerUid:uid}}],
 ['older horse-only rank','tsRankSpark01/horseRanks/ownerUid',{h:{ownerUid:uid}}],
 ['incoming friend request','friendRequests41/to',{r:{from:'uidB',to:uid}}],
 ['outgoing friend request','friendRequests41/from',{r:{from:uid,to:'uidB'}}],
 ['profile progress','publicProfiles41/uidA',{...emptyProfile,totals:{...emptyProfile.totals,wins:1}}],
 ['unknown malformed proof','tsCloudSave1/uidA/anonymousTransferCheck',{}],
 ['malformed profile','profiles26/uidA',false],
 ['unexpected profile field','publicProfiles41/uidA',{...emptyProfile,unknown:true}],
])test('free anonymous proof refuses '+name,async()=>{const h=harness({rows:{[key]:{value}}});await assert.rejects(h.F.assertEmptyAnonymous(h.api),/匿名ID/);assert.equal(h.api.auth.currentUser,h.user)});
test('permission denial, missing proof rule, or network failure never mean no progress',async()=>{for(const status of [401,403,404,500]){const h=harness({rows:{'tsCloudSave1/uidA/anonymousTransferCheck':{status,value:null}}});await assert.rejects(h.F.assertEmptyAnonymous(h.api),/匿名ID/)}const h=harness({failure:'tsRankSpark01/horseRanks/ownerUid'});await assert.rejects(h.F.assertEmptyAnonymous(h.api),/匿名ID/)});
test('UID changes during proof and non-anonymous auth refuse switch',async()=>{let h=harness({changeAt:'friendRequests41/to'});await assert.rejects(h.F.assertEmptyAnonymous(h.api),/匿名ID/);h=harness();h.user.isAnonymous=false;await assert.rejects(h.F.assertEmptyAnonymous(h.api));assert.equal(h.requests.length,0)});
const oldRules={rules:{'.read':false,'.write':false,friend25:{$code:{'.write':'friend-rule'}},profiles26:{$id:{'.write':'profile-rule','.read':'auth != null'}},publicProfiles41:{$uid:{'.write':'public-profile-rule'}},friendRequests41:{'.indexOn':['created'],'.read':'existing-query',$id:{'.write':'request-rule'}},tsRankSpark01:{horseRanks:{'.indexOn':'rp','.read':'old-query',$key:{'.write':'old-write'}}},tsRankSpark02:{'.write':'legacy-parent-write',active:{$uid:{'.write':'active-write'}},horseRanks:{'.indexOn':['rp'],'.read':'old-query',$key:{'.write':'old-write'}},trainerRanks:{$uid:{'.write':'score-write'}}}}};
test('offline free rules preserve friend/profile writes and rank reads but freeze all national writes',()=>{const before=structuredClone(oldRules),r=mergeFree(oldRules).rules;assert.deepEqual(oldRules,before);assert.deepEqual(r.friend25,before.rules.friend25);assert.equal(r.profiles26.$id['.write'],'profile-rule');assert.equal(r.publicProfiles41.$uid['.write'],'public-profile-rule');assert.equal(r.friendRequests41.$id['.write'],'request-rule');assert.match(r.friendRequests41['.read'],/existing-query/);
 for(const k of ['tsRankSpark01','tsRankSpark02']){const x=r[k];assert.equal(x['.write'],false);assert.equal(x.horseRanks.$key['.write'],false);assert.match(x.horseRanks['.read'],/old-query/);assert.match(x.horseRanks['.read'],/query.equalTo === auth.uid/);assert.deepEqual(x.horseRanks['.indexOn'],['rp','ownerUid'])}
 assert.equal(r.tsRankSpark02.active.$uid['.write'],false);assert.equal(r.tsRankSpark02.trainerRanks.$uid['.write'],false);for(const k of ['tsRankAuthority67','tsRankSpark03'])assert.deepEqual(r[k],{'.read':false,'.write':false});
});
test('free transfer proof is owner-anonymous, read-only and refuses direct progress or new server records',()=>{const r=mergeFree(oldRules).rules,rule=r.tsCloudSave1.$uid.anonymousTransferCheck;assert.equal(rule['.write'],false);assert.match(rule['.read'],/auth.uid === \$uid/);assert.match(rule['.read'],/sign_in_provider === 'anonymous'/);for(const p of ['tsRankSpark01/trainerRanks','tsRankSpark01/active','tsRankSpark02/trainerRanks','tsRankSpark02/active','friends26','matchRecords41','profileStyle49','tsRankAuthority67','tsRankSpark03'])assert.ok(rule['.read'].includes("root.child('"+p+"')"),p);assert.match(rule['.read'],/!data.parent\(\).child\('head'\).exists\(\)/);assert.match(rule['.read'],/!data.exists\(\)/);assert.equal(r.tsCloudSave1.$uid.head['.write'].includes('revision'),true)});
test('free rules refuse to overwrite existing cloud/new-server definitions and parent grants',()=>{for(const rules of [{tsCloudSave1:{}},{tsRankAuthority67:{'.read':true}},{'.write':true},{$any:{'.read':true}}])assert.throws(()=>mergeFree({rules}))});
test('free public entry points disable every national client without removing deferred engine',()=>{const base=path.resolve(__dirname,'../..'),s=fs.readFileSync(path.join(base,'index.html'),'utf8');assert.match(s,/mode43\('','vsLocked43','globe','全国対戦（オンライン）','新サーバー準備中・既存成績は保持','準備中',true\)/);assert.ok(!s.includes("$('vsSpark54').onclick"));assert.ok(!s.includes('src="national/spark2-host.js'));for(const p of ['beta','spark','spark2']){const html=fs.readFileSync(path.join(base,'national',p+'.html'),'utf8'),client=fs.readFileSync(path.join(base,'national',p+'-client.js'),'utf8');assert.match(html,/全国対戦は準備中/);assert.ok(!html.includes('<script'));assert.match(client,/async function (?:init|setup)\(\)\{\s*\/\/[^\n]+\n throw Error\('全国対戦は現在準備中/)}assert.ok(fs.existsSync(path.join(base,'national/server/authority.cjs')))});
