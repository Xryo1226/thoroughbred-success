'use strict';
const a=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const S=require('../spark-core.js'),R=require('../functions/rank-core.cjs'),{service}=require('../spark-service.js');
function setup(n,{coldTransactions=false,abortFirstRelease=false}={}){
 let now=Date.UTC(2026,11,16,5,20,1),serial=Promise.resolve(),ticks=0;const tree={};
 const read=p=>{let v=tree;for(const k of p.split('/'))v=v?.[k];return v==null?null:structuredClone(v)};
 function write(p,v){let o=tree,keys=p.split('/');for(const k of keys.slice(0,-1))o=o[k]??={};if(v===null)delete o[keys.at(-1)];else o[keys.at(-1)]=structuredClone(v)}
 let abortRelease=abortFirstRelease;
 const tx=(p,fn)=>{let run=serial.then(()=>{
  const old=read(p);
  if(coldTransactions&&p.includes('/active/')&&old&&fn(null)===undefined)return false;
  const next=fn(old);if(next===undefined)return false;
  if(abortRelease&&old&&next===null&&p.includes('/active/')){abortRelease=false;return false}
  write(p,next);return true
 });serial=run.catch(()=>{});return run};
 const transport={check(){},get:async p=>read(p),set:async(p,v)=>write(p,v),remove:async p=>write(p,null),transaction:tx,timestamp:()=>now+ticks++,top:async(p,k,n)=>Object.fromEntries(Object.entries(read(p)||{}).sort(([,x],[,y])=>y[k]-x[k]).slice(0,n))};
 const saves=Array.from({length:n},()=>null),source=i=>['C3','C2'].map(cls=>({id:'test'+cls,class:cls,snapshot:{name:'テスト'+i+cls,stats:Array(6).fill(60+i%30),dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:[],combos:{}}}));
 const make=i=>service({uid:'u'+i,db:transport,clock:()=>now,source:()=>source(i),storage:{get:()=>structuredClone(saves[i]),set:v=>saves[i]=structuredClone(v)},trainerName:()=>name(i)});
 const name=i=>'調教師'+i,clients=Array.from({length:n},(_,i)=>make(i)),call=(i,op,d={})=>clients[i].call(op,d);
 const join=(i,cls='C3',extra={})=>call(i,'Join',{horseId:'test'+cls,style:'先行',jockey:0,window:R.slot(now),...extra});
 return {read,write,call,join,make,saves,now:()=>now,setNow:v=>now=v};
}
test('Spark 18 distinct real participants, no host, same replay on every client, 19th separate and canceled',async()=>{
 const x=setup(19),wait=await Promise.all(Array.from({length:19},(_,i)=>x.join(i)));a.equal(new Set(wait.map(v=>v.id)).size,1);const id=wait[0].id,end=wait[0].closeAt;
 x.setNow(end+S.READ_GRACE+1);
 const r=await x.call(0,'Race',{raceId:id}),peer=await x.call(17,'Race',{raceId:id}),extra=await x.call(18,'Race',{raceId:id});
 a.equal(r.status,'running');a.deepEqual(r.roster,peer.roster);a.equal(r.replay,peer.replay);a.equal(r.roster.length,18);a.equal(extra.status,'cancelled');
 // Reconnect with fresh service instance, no host or server race result required.
 const reconnect=await x.make(1).call('State');a.equal(reconnect.active.replay,r.replay);
 x.setNow(r.finishAt+1);const ends=await Promise.all(Array.from({length:18},(_,i)=>x.call(i,'Race',{raceId:id})));a.ok(ends.every(v=>v.status==='finished'));a.deepEqual(ends[0].results,ends[17].results);a.equal(ends[0].results.length,18);
 const scores=x.saves[0].trainer;await x.call(0,'Race',{raceId:id});a.deepEqual(x.saves[0].trainer,scores);a.equal(scores.runs,1);a.equal(await x.read(S.PREFIX+'/active/u0'),null);
 a.equal((await x.call(0,'Leaderboard',{type:'horse'})).length,18);a.equal((await x.call(0,'Leaderboard',{type:'trainer'})).length,18);
});
test('Spark 6 participants canceled, left player can rejoin and no awards, one active entry',async()=>{
 const x=setup(7),r=await x.join(0);await a.rejects(x.join(0,'C2'),/すでに/);
 await x.call(0,'Leave',{raceId:r.id});await x.join(0);
 for(let i=1;i<6;i++)await x.join(i);x.setNow(r.closeAt+S.READ_GRACE+1);
 const v=await x.call(0,'Race',{raceId:r.id});a.equal(v.status,'cancelled');a.equal(x.saves[0].trainer.runs,0);await x.join(0);
});
test('special test: 20 entries select top 18, next after withdrawal, winner immediate promotion',async()=>{
 const x=setup(20),s=await x.call(0,'State'),id=s.special.find(r=>r.class==='C2').id,end=s.special.find(r=>r.class==='C2').closeAt;
 for(let i=0;i<20;i++)await x.join(i,'C2',{specialId:id});await x.call(19,'Leave',{raceId:id});
 x.setNow(end+S.READ_GRACE+1);const no=await x.call(0,'Race',{raceId:id});a.equal(no.status,'cancelled');
 const r=await x.call(1,'Race',{raceId:id});a.equal(r.status,'running');a.equal(r.roster.length,18);x.setNow(r.finishAt+1);
 const final=await x.call(1,'Race',{raceId:id});a.equal(final.results[0].afterClass,'C1');a.equal(final.results[0].instantPromotion,true);
});
test('browser bundled race engine is byte-identical to Node engine for the same frozen roster',()=>{
 const w={},ctx=vm.createContext({window:w});for(const name of ['spark-engine.js','spark-core.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',name),'utf8'),ctx);
 const end=S.endOf(Date.UTC(2026,11,16,5,30)),r=S.parse(S.raceId('ordinary','C3',end)),raw={};
 for(let i=0;i<12;i++)raw['u'+i]={horseId:'h'+i,class:'C3',end,cp:50,rp:1000,style:'先行',jockey:i,trainerName:'調教師'+i,joinedAt:end-5000+i,snapshot:JSON.stringify({name:'馬'+i,stats:Array(6).fill(70),dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:[],combos:{}})};
 const n=S.frozen(r,S.entries(raw,r),'u0'),b=w.TSSparkCore.frozen(r,w.TSSparkCore.entries(raw,r),'u0');a.equal(n.replay,b.replay);a.equal(JSON.stringify(n.results),JSON.stringify(b.results));
});

test('cold RTDB release, transient abort and immediate re-entry in another class',async()=>{
 const x=setup(1,{coldTransactions:true,abortFirstRelease:true}),r=await x.join(0);
 await x.call(0,'Leave',{raceId:r.id});a.equal(x.read(S.PREFIX+'/active/u0'),null);
 const other=await x.join(0,'C2');a.notEqual(other.id,r.id);
 await x.call(0,'Leave',{raceId:other.id});a.equal(x.read(S.PREFIX+'/active/u0'),null);
 a.equal((await x.join(0)).id,r.id);
});
test('orphaned lock is repaired at re-entry, but valid entry stays locked',async()=>{
 const x=setup(1,{coldTransactions:true}),r=await x.join(0);
 await a.rejects(x.join(0,'C2'),/すでに/);
 x.write(S.path(S.parse(r.id))+'/u0',null);
 const other=await x.join(0,'C2');a.notEqual(other.id,r.id);
 a.equal(x.read(S.PREFIX+'/active/u0').id,other.id);
});
