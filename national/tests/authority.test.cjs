'use strict';
const test=require('node:test'),a=require('node:assert/strict'),A=require('../server/authority.cjs'),S=require('../spark2-core.js'),{service}=require('../spark2-service.js'),{merge}=require('../server/merge-rules.cjs'),{buildSeed}=require('../server/build-seed.cjs');
const start=Date.UTC(2026,11,23,6,40,1),uid='uidA';
function ledger(){return {enabled:true,generation:7,cutoverAt:start-1000,accounts:{[uid]:A.blank()}}}
function finish(root,{id=S.id('ordinary','C3',start,'芝'),className='C3',after='C3',cp=50,afterCp=65,rp=1000,afterRp=1020,revision=0,now=start+100000,finishAt=now-1,generation=root.generation}={}){
 const r=S.parse(id),v={id,status:'finished',finishAt,results:[{uid,localId:'testC3_0',name:'馬A',place:1,tpDelta:24,beforeClass:className,beforeCp:cp,beforeRp:rp,afterClass:after,afterCp,afterRp}]};
 return A.applySettlement(root,{uid,generation,revision,r,v,now,name:'調教師'});
}
test('authoritative settlement is atomic, exact once, stale generation and revision are rejected',()=>{
 const l=ledger(),one=finish(l).root;a.equal(one.accounts[uid].trainer.runs,1);a.equal(one.trainerRanks[uid].tp,24);a.equal(Object.values(one.horseRanks)[0].rp,1020);
 a.equal(finish(one).duplicate,true);a.deepEqual(finish(one).root,one);
 a.throws(()=>finish(one,{id:S.id('ordinary','C3',start+1,'芝'),revision:0}),/古い/);
 a.throws(()=>finish(one,{generation:6}),/世代/);
 a.throws(()=>finish(ledger(),{finishAt:start+100001}),/未確定/);
 a.throws(()=>finish(ledger(),{id:S.id('ordinary','C3',start-1001,'芝')}),/世代/);
});
test('legitimate demotion and RP loss are applied, not blocked by monotonic ranking score guards',()=>{
 const l=ledger(),x=l.accounts[uid];x.trainer={runs:1,wins:0,tp:0};x.ratings.testC3_0={class:'C2',cp:5,rp:1000,runs:1,wins:0,specialWins:0};
 const r=S.parse(S.id('ordinary','C2',start,'芝')),v={id:r.id,status:'finished',finishAt:start+20,results:[{uid,localId:'testC3_0',name:'馬A',place:8,tpDelta:0,beforeClass:'C2',beforeCp:5,beforeRp:1000,afterClass:'C3',afterCp:50,afterRp:970}]};
 const out=A.applySettlement(l,{uid,generation:7,revision:0,r,v,now:start+21,name:'調教師'}).root;
 a.equal(out.accounts[uid].ratings.testC3_0.class,'C3');a.equal(out.accounts[uid].ratings.testC3_0.rp,970);a.equal(out.accounts[uid].trainer.runs,2);
});
test('mismatched registered prior rank cannot publish a stale result',()=>{a.throws(()=>finish(ledger(),{rp:900}),/一致/);a.equal(ledger().accounts[uid].trainer.runs,0)});
function harness(){
 let now=start,tail=Promise.resolve();const tree={[A.LEDGER]:{enabled:true,generation:7,cutoverAt:start-1,accounts:{}}};
 const read=p=>{let v=tree;for(const k of p.split('/'))v=v?.[k];return v==null?null:structuredClone(v)};
 const write=(p,v)=>{const ks=p.split('/');let d=tree;for(const k of ks.slice(0,-1))d=d[k]??={};if(v===null)delete d[ks.at(-1)];else d[ks.at(-1)]=structuredClone(v)};
 const db={get:async p=>read(p),set:async(p,v)=>write(p,v),remove:async p=>write(p,null),transaction:(p,fn)=>{const f=tail.then(()=>{const v=fn(read(p));if(v===undefined)return false;write(p,v);return true});tail=f.catch(()=>{});return f},timestamp:()=>now,top:async p=>read(p),check(){}};
 const horses=Array.from({length:3},(_,i)=>({id:'testC3_'+i,class:'C3',snapshot:{name:'馬'+i,stats:Array(6).fill(80),dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:[],combos:{}}}));
 const make=async(i)=>{const who='user'+i,name=()=>who,{generation,account}=await A.openAccount(db,who,7,false),auth=A.authority({db,uid:who,generation,account,clock:()=>now,name});return service({uid:who,db,source:()=>horses,trainerName:name,clock:()=>now,authority:auth,prefix:A.ROOMS,rankingPrefix:A.LEDGER})};
 return {read,write,db,make,now:()=>now,setNow:v=>now=v};
}
test('two users race through trusted service, concurrent duplicate receipt & old browser writes cannot roll back scores',async()=>{
 const x=harness(),c0=await x.make(0),c1=await x.make(1),choice={surface:'芝',horses:[0,1,2].map(i=>({horseId:'testC3_'+i,style:'先行',jockey:0}))};
 let r=await c0.call('Join',choice);r=await c1.call('Join',choice);a.ok(x.read(A.ROOMS+'/active/user0'));a.equal(x.read(A.LEGACY+'/active/user0'),null);
 x.setNow(r.closeAt+S.GRACE+1);const running=await c0.call('Race',{raceId:r.id});a.equal(running.status,'running');x.setNow(running.finishAt+1);
 const copy0=await x.make(0);await Promise.all([c0.call('Race',{raceId:r.id}),copy0.call('Race',{raceId:r.id}),c1.call('Race',{raceId:r.id})]);
 const saved=x.read(A.LEDGER);a.equal(saved.accounts.user0.trainer.runs,3);a.equal(saved.accounts.user1.trainer.runs,3);a.equal(Object.keys(saved.accounts.user0.receipts).length,1);
 // A pre-update tab can still try to write old RTDB paths; no path alias to authority.
 x.write(A.LEGACY+'/trainerRanks/user0',{name:'old',tp:0,runs:0,wins:0});
 x.write(A.LEGACY+'/horseRanks/user0_testC3_0',{ownerUid:'user0',rp:1});
 a.deepEqual(x.read(A.LEDGER),saved);
 const fresh=await x.make(0),state=await fresh.call('State');a.equal(state.trainer.runs,3);const ranks=await fresh.call('Leaderboard',{type:'horse'});a.equal(ranks.length,6);
});
test('existing server or local legacy rank requires verified migration; no zero account is created',async()=>{
 const x=harness();x.write(A.LEGACY+'/trainerRanks/old',{runs:3,tp:12,wins:1});await a.rejects(A.openAccount(x.db,'old',7,false),/移行/);await a.rejects(A.openAccount(x.db,'old2',7,true),/移行/);a.equal(x.read(A.LEDGER+'/accounts/old'),null);a.equal(x.read(A.LEDGER+'/accounts/old2'),null);
});
test('migration matches old public records exactly and preserves CP, RP, class and wins, disabled by default',()=>{
 const h={class:'C2',cp:19,rp:1234,runs:4,wins:1,specialWins:0},t={runs:4,wins:1,tp:25},old={trainerRanks:{[uid]:{name:'調教師',...t}},horseRanks:{one:{ownerUid:uid,horseId:'horse1',name:'馬A',class:h.class,rp:h.rp,runs:h.runs,wins:h.wins}}},verified={[uid]:{ratings:{horse1:h},trainer:t,pending:[]}};
 const seed=buildSeed({old,verified,generation:7,cutoverAt:start});a.equal(seed.enabled,false);a.deepEqual(seed.accounts[uid].ratings.horse1,h);a.deepEqual(seed.accounts[uid].trainer,t);
 a.throws(()=>buildSeed({old,verified:{[uid]:{...verified[uid],trainer:{...t,runs:3}}},generation:7,cutoverAt:start}),/一致/);
});
test('proposed server-only rules block legacy rank writes and preserve unrelated rules; ancestor grants rejected',()=>{
 const src={rules:{'.write':false,'.read':false,profiles26:{'.read':'auth != null'},tsRankSpark02:{horseRanks:{$k:{'.write':'auth != null'}},trainerRanks:{$u:{'.write':'auth.uid === $u'}},rounds:{'.read':'auth != null'}}}};
 const m=merge(src);a.equal(m.rules.tsRankSpark02.horseRanks.$k['.write'],false);a.equal(m.rules.tsRankSpark02.trainerRanks.$u['.write'],false);a.deepEqual(m.rules[A.LEDGER],{'.read':false,'.write':false});a.deepEqual(m.rules[A.ROOMS],{'.read':false,'.write':false});a.deepEqual(m.rules.profiles26,src.rules.profiles26);a.deepEqual(m.rules.tsRankSpark02.rounds,src.rules.tsRankSpark02.rounds);
 a.throws(()=>merge({rules:{...src.rules,'.write':true}}),/上位/);
});
test('an unverified legacy score on another device cannot be silently reset by an already-created blank account',async()=>{
 const x=harness();await A.openAccount(x.db,'user0',7,false);await a.rejects(A.openAccount(x.db,'user0',7,true),/未照合/);a.equal(x.read(A.LEDGER+'/accounts/user0').trainer.runs,0);
});
