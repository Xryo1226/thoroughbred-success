'use strict';
// Local-only DEV harness. Uses the same rank service but no Firebase project or internet.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {DB}=require('./fake-db.cjs'),{service,PREFIX}=require('../functions/rank-service.cjs');
const {authority,hash}=require('../functions/horse-proof.cjs'),{trainingService}=require('../functions/training-service.cjs');
const auth=authority(require('node:crypto').randomBytes(48).toString('hex'),{allowDev:true}),db=new DB(),rank=service(db,{verifyHorse:auth.verify}),training=trainingService(db,{authority:auth,devOnly:true});
const {betaService,PREFIX:BETA,digest}=require('../functions/beta-service.cjs'),beta=betaService(db);
const base=path.resolve(__dirname,'../..');
async function init(){
 await db.collection(PREFIX+'Config').doc('main').set({enabled:true,trainingPreview:true});
 await db.collection(BETA+'Config').doc('main').set({enabled:true,expiresAt:Date.now()+48*3600000,maxUsers:32,memberCount:0,inviteHash:digest('local-beta-test-1234'),signingKey:require('node:crypto').randomBytes(48).toString('hex')});
 for(let i=0;i<30;i++)for(const [suffix,cls] of [['','C3'],['b','C2']])await db.collection(PREFIX+'Horses').doc('h'+i+suffix).set(auth.certifyDev({ownerUid:'u'+i,provenance:'server-v1',eligible:true,retired:true,class:cls,rp:1000+i*2,cp:50,revision:0,snapshot:{name:(suffix?'ブレイブ':'グラン')+'テスト'+(i+1),stats:[76+i%8,68,81,72,70,70],dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:['末脚○'],combos:{}}},'h'+i+suffix,'fixture'+i+suffix,0,hash(i+suffix)));
 const now=Date.now();await db.collection(PREFIX+'Races').doc('devspecial').set({id:'devspecial',kind:'special',class:'C2',condition:{venue:'東京',surface:'芝',dist:1600,going:'良'},status:'open',openAt:now-1000,closeAt:now+10*60*1000,registrationCount:0,entries:[]});
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
init().then(()=>{
const srv=http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://localhost');
  if(u.pathname==='/__tsrank_beta_dev'&&req.method==='POST'){
   let body='';for await(const c of req){body+=c;if(body.length>20000)throw Error('request too large')}
   const {uid,op,data}=JSON.parse(body);if(!/^u([0-9]|[12][0-9])$/.test(uid))throw Error('invalid test uid');
   const out=await beta.dispatch(uid,op,data);res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(out));return;
  }
  if(u.pathname.startsWith('/__tsrank_dev/')&&req.method==='POST'){
   let body='';for await(const c of req){body+=c;if(body.length>10000)throw Error('request too large')}const {uid,data}=JSON.parse(body);
   if(!/^u([0-9]|[12][0-9])$/.test(uid))throw Error('invalid test uid');
   const op=u.pathname.split('/').at(-1);let out;
   switch(op){case 'TrainingState':out=await training.state(uid);break;case 'TrainingStart':out=await training.start(uid,data);break;case 'TrainingApply':out=await training.apply(uid,data);break;case 'State':out=await rank.state(uid);break;case 'Join':out=await rank.join(uid,data);break;case 'Leave':out=await rank.leave(uid,data.raceId);break;case 'Race':out=await rank.getRace(uid,data.raceId);break;case 'Leaderboard':out=await rank.leaderboard(data.type);break;default:throw Error('unknown op')}
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(out));return;
  }
  let p=path.resolve(base,'.'+u.pathname);if(p===base)p=path.join(base,'national/preview.html');
  if(!p.startsWith(base+path.sep)||!['.html','.js','.css'].includes(path.extname(p))||p.includes('/functions/')||p.includes('/tests/')){res.writeHead(404);res.end();return}
  if(!fs.existsSync(p)){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':types[path.extname(p)],'Cache-Control':'no-store'});res.end(fs.readFileSync(p));
 }catch(e){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.message}))}
});srv.listen(Number(process.env.PORT||8765),'127.0.0.1',()=>console.log('DEV http://127.0.0.1:'+srv.address().port+'/national/preview.html?rankPreview=1&rankDevUid=u0'));setInterval(()=>rank.tick().catch(console.error),2000).unref()
});
