'use strict';
const test=require('node:test'),a=require('node:assert/strict'),S=require('../spark2-core.js'),{service}=require('../spark2-service.js');
function setup(n){let now=Date.UTC(2026,11,16,6,40,1),serial=Promise.resolve();const tree={},saves=Array(n).fill(null);
 const read=p=>{let v=tree;for(let k of p.split('/'))v=v?.[k];return v==null?null:structuredClone(v)};
 const write=(p,v)=>{let o=tree,k=p.split('/');for(const x of k.slice(0,-1))o=o[x]??={};if(v==null)delete o[k.at(-1)];else o[k.at(-1)]=structuredClone(v)};
 const tx=(p,fn)=>{const run=serial.then(()=>{const old=read(p);if(old&&fn(null)===undefined)return false;const next=fn(old);if(next===undefined)return false;write(p,next);return true});serial=run.catch(()=>{});return run};
 const db={check(){},get:async p=>read(p),set:async(p,v)=>{if(read(p)&&p.includes('/players/'))throw Error('existing entry');write(p,v)},remove:async p=>write(p,null),transaction:tx,timestamp:()=>now,top:async p=>read(p)};
 const source=i=>['C3','C2'].flatMap(c=>Array.from({length:3},(_,j)=>({id:c+'_'+j,class:c,snapshot:{name:'馬'+i+'_'+j,stats:Array(6).fill(62+i%10+j),dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:[],combos:{}}})));
 const make=i=>service({uid:'u'+i,db,clock:()=>now,storage:{get:()=>structuredClone(saves[i]),set:v=>saves[i]=structuredClone(v)},source:()=>source(i),trainerName:()=>('調教師'+i)});
 const clients=Array.from({length:n},(_,i)=>make(i)),call=(i,op,d={})=>clients[i].call(op,d),join=(i,n=3,c='C3',extra={})=>call(i,'Join',{surface:'芝',horses:Array.from({length:n},(_,j)=>({horseId:c+'_'+j,style:'先行',jockey:0})),...extra});
 return {now:()=>now,advance:t=>now+=t,setNow:t=>now=t,read,write,saves,call,join,make}}
test('2 users, 6 horses start 30s countdown and receive all per-horse points exactly once',async()=>{const x=setup(2),s=await x.join(0);a.equal(s.waiting,true);x.advance(125000);const w=await x.call(0,'Race',{raceId:s.id});a.equal(w.waiting,true);const r=await x.join(1);a.equal(r.id,s.id);a.equal(r.registrationCount,6);a.equal(r.playerCount,2);a.equal(r.waiting,false);a.equal(r.closeAt,x.now()+30000);x.setNow(r.closeAt+S.GRACE+1);const a0=await x.call(0,'Race',{raceId:s.id}),a1=await x.call(1,'Race',{raceId:s.id});a.equal(a0.status,'running');a.equal(a0.replay,a1.replay);a.equal(JSON.parse(a0.replay).intervalMs,45);x.setNow(a0.finishAt+1);const end=await x.call(0,'Race',{raceId:s.id});await x.call(1,'Race',{raceId:s.id});a.equal(end.results.length,6);a.equal(x.saves[0].trainer.runs,3);a.equal(x.saves[1].trainer.runs,3);a.equal(Object.keys(x.saves[0].ratings).length,3);await x.call(0,'Race',{raceId:s.id});a.equal(x.saves[0].trainer.runs,3);a.equal(x.read(S.PREFIX+'/active/u0'),null)});
test('18 horses immediately close, overflow fairness first entry for each user',async()=>{const x=setup(7);let r;for(let i=0;i<6;i++)r=await x.join(i);a.equal(r.registrationCount,18);a.equal(r.closeAt,x.now()+800);const extra=await x.join(6);a.equal(extra.id,r.id);a.equal(extra.registrationCount,21);a.equal(extra.roster.length,18);a.ok(Array.from({length:7},(_,i)=>'u'+i).every(uid=>extra.roster.some(h=>h.uid===uid)));x.setNow(r.closeAt+S.GRACE+1);const next=await x.make(6).call('Race',{raceId:r.id});a.equal(next.status,'running')});
test('cancel and immediately register 3 horses in new class, then 5-head cancellation',async()=>{const x=setup(2),r=await x.join(0);await x.call(0,'Leave',{raceId:r.id});a.equal(x.read(S.PREFIX+'/active/u0'),null);const other=await x.join(0,3,'C2');a.equal(other.class,'C2');await x.join(1,2,'C2');x.setNow(other.closeAt+S.GRACE+1);const end=await x.call(0,'Race',{raceId:other.id});a.equal(end.status,'cancelled');a.equal(x.saves[0].trainer.runs,0)});
test('mixed class, duplicate horse, 4 horses and other active race rejected',async()=>{const x=setup(1),p={horseId:'C3_0',style:'先行',jockey:0};await a.rejects(()=>x.call(0,'Join',{surface:'芝',horses:[p,p]}));await a.rejects(()=>x.call(0,'Join',{surface:'芝',horses:[p,{...p,horseId:'C2_1'}]}));await a.rejects(()=>x.join(0,4));await x.join(0);await a.rejects(()=>x.join(0,1,'C2'),/すでに/)});
test('class special, 6 horses, winner instant promotion',async()=>{const x=setup(2),s=await x.call(0,'State'),id=s.special.find(x=>x.class==='C2').id;const r=await x.join(0,3,'C2',{specialId:id});await x.join(1,3,'C2',{specialId:id});x.setNow(r.closeAt+S.GRACE+1);const v=await x.call(0,'Race',{raceId:id});x.setNow(v.finishAt+1);const end=await x.call(0,'Race',{raceId:id});a.equal(end.results[0].afterClass,'C1');a.equal(end.results[0].instantPromotion,true)});

test('new queue opens immediately after previous cutoff, including cold transaction cache',async()=>{const x=setup(3);const r=await x.join(0);const next=await x.join(1);x.setNow(next.closeAt+S.GRACE+1);const fresh=await x.join(2);a.notEqual(fresh.id,r.id);a.equal(fresh.waiting,true);a.equal(fresh.registrationCount,3);const first=await x.call(0,'Race',{raceId:r.id});a.equal(first.status,'running')});
test('turf and dirt queues are isolated, conditions hidden until cutoff, deterministic after cutoff',async()=>{
 const x=setup(4),t=await x.join(0),d=await x.join(1,3,'C3',{surface:'ダート'});a.notEqual(t.id,d.id);a.deepEqual(t.condition,{surface:'芝'});a.deepEqual(d.condition,{surface:'ダート'});
 await a.rejects(()=>x.join(0,3,'C3',{surface:'ダート'}),/すでに/);
 const t2=await x.join(2),d2=await x.join(3,3,'C3',{surface:'ダート'});a.equal(t.id,t2.id);a.equal(d.id,d2.id);a.equal(t2.registrationCount,6);a.equal(d2.registrationCount,6);
 x.setNow(t2.closeAt+S.GRACE+1);await a.rejects(()=>x.call(0,'Leave',{raceId:t.id}),/取り消せません/);
 const v=await x.call(0,'Race',{raceId:t.id}),v2=await x.make(2).call('Race',{raceId:t.id}),w=await x.call(1,'Race',{raceId:d.id});a.deepEqual(v.condition,v2.condition);a.equal(v.replay,v2.replay);
 const E=require('../functions/race-engine.cjs');for(const r of [v,w]){a.ok(E.courses[r.condition.venue][r.condition.surface].includes(r.condition.dist));a.ok(['良','稍重','重','不良'].includes(r.condition.going))}
 a.equal(v.condition.surface,'芝');a.equal(w.condition.surface,'ダート');
});
test('special race surface selection is explicit and legacy IDs still parse',async()=>{
 const x=setup(2),s=await x.call(0,'State'),t=s.special.find(y=>y.class==='C2'&&y.surface==='芝'),d=s.special.find(y=>y.class==='C2'&&y.surface==='ダート');a.notEqual(t.id,d.id);a.deepEqual(d.condition,{surface:'ダート'});a.equal(t.closeAt,d.closeAt);
 await a.rejects(()=>x.join(0,3,'C2',{specialId:d.id}),/更新/);const r=await x.join(0,3,'C2',{specialId:d.id,surface:'ダート'});a.equal(r.class,'C2');a.deepEqual(r.condition,{surface:'ダート'});
 const legacy=S.parse(S.id('ordinary','C3',x.now()));a.equal(legacy.class,'C3');a.equal(legacy.surface,undefined);a.ok(S.path(legacy).includes('/ordinary/C3/'));
});
test('unread result shown once across sessions, previous result retained, ratings and ranking names preserved',async()=>{
 const x=setup(2);let r=await x.join(0);r=await x.join(1);x.setNow(r.closeAt+S.GRACE+1);const v=await x.call(0,'Race',{raceId:r.id});x.setNow(v.finishAt+1);await x.call(0,'Race',{raceId:r.id});await x.call(1,'Race',{raceId:r.id});
 const reopened=x.make(0),s=await reopened.call('State');a.equal(s.active.id,r.id);a.equal(s.lastResult.id,r.id);const tp=s.trainer.tp;await reopened.call('AcknowledgeResult',{raceId:r.id});const again=await x.make(0).call('State');a.equal(again.active,null);a.equal(again.lastResult.id,r.id);a.equal(again.trainer.tp,tp);a.equal(again.trainer.runs,3);
 const ranks=await reopened.call('Leaderboard',{type:'horse'});a.equal(ranks.length,6);a.ok(ranks.every(y=>y.trainerName===('調教師'+y.ownerUid.slice(1))));
 // Migration: already existing results without a seen flag are treated as history.
 delete x.saves[0].seenResultId;const old=await x.make(0).call('State');a.equal(old.active,null);a.equal(old.lastResult.id,r.id);
});
test('gauge transitions use recorded values, promotion reset and demotion reset',()=>{
 const {plan,rpRange}=require('../spark2-results.js');let h={beforeClass:'C3',afterClass:'C2',beforeCp:95,afterCp:50,beforeRp:1000,afterRp:1030};a.deepEqual(plan(h).cp,[95,100,50]);a.equal(plan(h).change,1);a.deepEqual(plan({...h,beforeClass:'C2',afterClass:'C3',beforeCp:5}).cp,[5,0,50]);a.deepEqual(plan({...h,afterClass:'C3',afterCp:90}).cp,[95,90]);a.ok(rpRange(0,0)[1]>0);a.equal(rpRange(999999,1000000)[1],1000000)
});
test('rules migration generator retains legacy and friend rules, rejects unknown edits, idempotent',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),html=fs.readFileSync(require.resolve('../spark2-rules.html'),'utf8'),script=html.match(/<script>([\s\S]*?)<\/script>/)[1],nodes=Object.fromEntries(['old','out','merge','copy','msg'].map(id=>[id,{}]));
 const ctx={document:{getElementById:id=>nodes[id]},structuredClone};vm.runInNewContext(script+';this.previous=previous;this.fragment=fragment',ctx);
 const old={rules:{'.read':false,'.write':false,friendRooms41:{x:{'.read':false}},profiles26:{},tsRankSpark02:ctx.previous.tsRankSpark02}};nodes.old.value=JSON.stringify(old);nodes.merge.onclick();const merged=JSON.parse(nodes.out.value);a.deepEqual(merged.rules.friendRooms41,old.rules.friendRooms41);a.deepEqual(merged.rules.tsRankSpark02,JSON.parse(JSON.stringify(ctx.fragment.tsRankSpark02)));nodes.old.value=nodes.out.value;nodes.merge.onclick();a.deepEqual(JSON.parse(nodes.out.value),merged);
 old.rules.tsRankSpark02={unexpected:true};nodes.old.value=JSON.stringify(old);nodes.merge.onclick();a.equal(nodes.out.value,'');a.equal(nodes.copy.disabled,true);
 const f=merged.rules.tsRankSpark02;a.ok(f.lobbies.$class['.write'].includes('(_[td])?'));a.equal(f.trainerRanks.$uid.name['.read'],'auth != null');a.equal(f.horseRanks.$key.class['.validate'],ctx.previous.tsRankSpark02.horseRanks.$key.class['.validate'])
});
