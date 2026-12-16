'use strict';
// Closed, disposable beta only. NEVER calls official tsRankV1 collections.
const crypto=require('node:crypto'),core=require('./rank-core.cjs'),{service}=require('./rank-service.cjs'),{authority,hash}=require('./horse-proof.cjs');
const PREFIX='tsRankBetaV1',DATABASE='ts-rank-beta';
const read=s=>s.exists?s.data():null;
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
function safeEq(a,b){return typeof a==='string'&&typeof b==='string'&&/^[a-f0-9]{64}$/.test(a)&&/^[a-f0-9]{64}$/.test(b)&&crypto.timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'))}
function shape(a,required,optional=[]){core.assert(a&&typeof a==='object'&&!Array.isArray(a)&&required.every(k=>Object.hasOwn(a,k))&&Object.keys(a).every(k=>required.includes(k)||optional.includes(k)),'入力情報が不正です')}
function makeStarter(uid,name,cls){
 return {ownerUid:uid,provenance:'server-v1',eligible:true,retired:true,class:cls,rp:1000,cp:50,revision:0,snapshot:{name,stats:cls==='C3'?[78,72,78,72,70,72]:[82,76,82,76,74,76],dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:['末脚○'],combos:{}}};
}
function betaService(db,{clock=Date.now,rankFactory=service}={}){
 const coll=n=>db.collection(PREFIX+n),config=coll('Config').doc('main'),members=coll('Members'),horses=coll('Horses'),races=coll('Races');
 function validateConfig(c){
  core.assert(c&&c.enabled===true&&Number.isSafeInteger(c.expiresAt)&&clock()<c.expiresAt,'現在は全国対戦の招待テスト期間外です');
  core.assert(Number.isInteger(c.maxUsers)&&c.maxUsers>=7&&c.maxUsers<=36&&Number.isInteger(c.memberCount)&&c.memberCount>=0&&c.memberCount<=c.maxUsers&&typeof c.signingKey==='string'&&c.signingKey.length>=64&&/^[a-f0-9]{64}$/.test(c.inviteHash),'テスト設定が不正です');
  return c;
 }
 async function configNow(){return validateConfig(read(await config.get()))}
 function credentials(c){return authority(c.signingKey,{allowDev:true})}
 async function access(uid){core.assert(core.id(uid),'ログインしてください');const [c,m]=await Promise.all([config.get(),members.doc(uid).get()]);const conf=validateConfig(read(c));const member=read(m);core.assert(member&&member.uid===uid,'招待コードでテスト参加登録してください');return {conf,member,auth:credentials(conf)}}
 async function status(uid){
  const c=read(await config.get());
  if(!c?.enabled||clock()>=c.expiresAt)return {open:false,registered:false};
  validateConfig(c);const m=read(await members.doc(uid).get());
  return {open:true,registered:!!m,expiresAt:c.expiresAt,maxUsers:c.maxUsers,memberCount:c.memberCount,...(m?{trainerName:m.name,imports:m.importIds.length}:{})};
 }
 async function enroll(uid,d){
  shape(d,['code','trainerName']);core.assert(core.id(uid)&&typeof d.code==='string'&&d.code.length>=12&&d.code.length<=80,'招待コードを確認してください');
  const name=core.cleanName(d.trainerName),codeHash=digest(d.code.trim()),memberRef=members.doc(uid);
  return db.runTransaction(async tx=>{
    const c=validateConfig(read(await tx.get(config))),existing=read(await tx.get(memberRef));
    if(existing)return {registered:true,trainerName:existing.name,imports:existing.importIds.length};
    core.assert(safeEq(c.inviteHash,codeHash),'招待コードが違います');
    core.assert(c.memberCount<c.maxUsers,'テスト参加人数が上限に達しています');
    const auth=credentials(c);
    for(const [suffix,cls,label] of [['c3','C3','テストC3'],['c2','C2','テストC2']]){
      const hid='beta_'+uid+'_'+suffix;
      // The beta authority signs only test fixtures/imports. Never official credentials.
      tx.create(horses.doc(hid),auth.certifyDev(makeStarter(uid,name.slice(0,12)+' '+label,cls),hid,'sample_'+suffix,0,hash([uid,suffix])));
    }
    tx.create(memberRef,{uid,name,importIds:[],enrolledAt:clock()});
    tx.update(config,{memberCount:c.memberCount+1});
    return {registered:true,trainerName:name,imports:0};
  });
 }
 async function importHorse(uid,d){
  shape(d,['snapshot','requestId']);core.assert(core.id(d.requestId),'操作IDが不正です');
  // Untrusted local archive: explicit beta-only import. Does not establish genuine career provenance.
  const raw={ownerUid:uid,provenance:'server-v1',eligible:true,retired:true,class:'C3',rp:1000,cp:50,revision:0,snapshot:d.snapshot};
  raw.snapshot=core.validateHorse(raw,uid);
  const memberRef=members.doc(uid),horseRef=horses.doc('beta_'+uid+'_i_'+d.requestId);
  return db.runTransaction(async tx=>{
    const c=validateConfig(read(await tx.get(config))),m=read(await tx.get(memberRef)),old=read(await tx.get(horseRef));
    core.assert(m&&m.uid===uid,'招待コードでテスト参加登録してください');
    if(old){core.assert(m.importIds.includes(horseRef.id)&&hash(old.snapshot)===hash(raw.snapshot),'同一操作IDの内容が異なります');return {horseId:horseRef.id,imports:m.importIds.length}}
    core.assert(m.importIds.length<3,'持込馬は最大3頭です');
    const auth=credentials(c),cert=auth.certifyDev(raw,horseRef.id,'import_'+d.requestId,0,hash(raw.snapshot));
    tx.create(horseRef,cert);tx.update(memberRef,{importIds:[...m.importIds,horseRef.id]});
    return {horseId:horseRef.id,imports:m.importIds.length+1};
  })
 }
 const WINDOW=5*60*1000;
 async function special(c,now=clock()){
  // One repeatable C2 special in each five-minute beta window. Creating occurs only on a tester's request.
  const w=Math.floor(now/WINDOW),ref=races.doc('beta_special_c2_'+w);
  const closeAt=Math.min((w+1)*WINDOW,c.expiresAt);
  if(closeAt-now<1000)return;
  await db.runTransaction(async tx=>{
    if((await tx.get(ref)).exists)return;
    tx.create(ref,{id:ref.id,kind:'special',class:'C2',condition:{venue:'東京',surface:'芝',dist:1600,going:'良'},status:'open',openAt:w*WINDOW,closeAt,registrationCount:0,entries:[]});
  })
 }
 async function dispatch(uid,op,data={}){
  core.assert(core.id(uid),'ログインしてください');
  if(op==='Status')return status(uid);
  if(op==='Enroll')return enroll(uid,data);
  if(op==='Import')return importHorse(uid,data);
  const {conf,member,auth}=await access(uid);
  const rank=rankFactory(db,{prefix:PREFIX,verifyHorse:auth.verify,clock});
  switch(op){
    case 'State':await special(conf);return rank.state(uid);
    case 'Join':shape(data,['horseId','style','jockey','window'],['specialId','trainerName']);return rank.join(uid,{...data,trainerName:member.name});
    case 'Leave':shape(data,['raceId']);return rank.leave(uid,data.raceId);
    case 'Race':shape(data,['raceId']);return rank.getRace(uid,data.raceId);
    case 'Leaderboard':shape(data,['type']);return rank.leaderboard(data.type);
    default:throw Error('未対応の操作です');
  }
 }
 return {dispatch};
}
module.exports={betaService,PREFIX,DATABASE,digest};
