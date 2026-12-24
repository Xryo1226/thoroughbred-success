'use strict';
// Regression for the current photo replay implementation and national shared clock.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),V=require('../spark2-race-view.js'),E=require('../functions/race-engine.cjs');
const source=fs.readFileSync(require.resolve('../../index.html'),'utf8');
const start=source.indexOf('function replayClock1021('),end=source.indexOf('function cinemaAudio137(',start);
const cl=(v,a,b)=>Math.min(b,Math.max(a,v)),ctx={cl};
vm.runInNewContext(source.slice(start,end)+';this.cinema=cinema137;this.time=cinemaTime137;this.view=view067',ctx);
function replay(times){
 const xs=times.map(([num,finish])=>({num,finish,displayFinish067:finish,velocity:16,lane:num%5}));
 const frames=Array.from({length:Math.ceil(Math.max(...xs.map(h=>h.finish)))+1},(_,t)=>xs.map(h=>[Math.min(100,t/h.finish*100),h.lane]));
 return {xs,frames,end:Math.ceil(Math.max(...xs.map(h=>h.displayFinish067)))+14,d:1600};
}
const duration=cut=>(cut.stop-cut.start)*cut.slow+cut.hold+10;
for(const [name,times,nums,top,winners] of [
 ['player second by a head',[[1,100.4],[2,100],[3,105]],[1],5,[2]],
 ['player first',[[2,100.4],[1,100],[3,105]],[1],5,[1]],
 ['third/fourth photo does not rewind to a distant winner',[[1,104.4],[2,100],[3,104],[4,102],[5,110]],[1],5,[3]],
 ['fifth/sixth photo (player sixth)',[[1,110.6],[2,100],[3,102],[4,104],[5,106],[6,110]],[1],5,[6]],
 ['seventh still involved in fifth-place blanket finish',[[1,110.5],[2,100],[3,102],[4,104],[5,106],[6,110],[7,110.25]],[1],5,[6]],
 ['three horses within a length of the player',[[3,100],[2,100.3],[1,100.6]],[1],5,[3]],
 ['exact one-length limit',[[1,101.28],[2,100],[3,105]],[1],5,[2]],
 ['two different player contests',[[1,100.4],[2,104.4],[3,100],[4,104]],[1,2],5,[3,4]],
 ['Dream race: distant winner, battle for second/third',[[3,100],[1,106.3],[2,106]],null,3,[2]],
 ['Dream race: separate first and third contests',[[3,100],[1,100.3],[2,107],[4,107.5]],null,3,[3,2]],
 ['Dream race: three close horses form a single group',[[1,100],[2,100.4],[3,100.8]],null,3,[1]],
 ['exact dead heat',[[2,100],[1,100],[3,105]],[1],5,[2]]
]){
 test('photo finish '+name,()=>{
  const p=replay(times),before=JSON.stringify(p),cin=ctx.cinema(p,nums,top);
  assert.ok(cin);assert.equal(cin.cuts.length,winners.length);assert.equal(cin.stop,cin.cuts[0].stop);
  let at=p.end;
  for(let i=0;i<cin.cuts.length;i++){
   const cut=cin.cuts[i],w=p.xs.find(x=>x.num===winners[i]);
   assert.equal(cut.stop,w.displayFinish067);assert.equal(cut.nums[0],w.num);
   assert.equal(cut.start,Math.max(0,cut.stop-5));assert.equal(cut.slow,15);assert.equal(cut.hold,34);
   const freeze=ctx.time(p,cin,at+(cut.stop-cut.start)*cut.slow+1);
   assert.equal(freeze.mode,'freeze');assert.equal(freeze.t,cut.stop);
   const view=ctx.view(p,freeze.t),leader=view.find(x=>x.num===w.num);
   assert.ok(Math.abs(leader.pos-100)<1e-8);
   assert.ok(cut.nums.every(n=>view.find(x=>x.num===n).pos<=100+1e-8),'no horse in this contest has already passed the line');
   assert.equal(ctx.time(p,cin,at+duration(cut)-1).mode,'runout');at+=duration(cut);
  }
  assert.equal(ctx.time(p,cin,at+.00001).done,true);
  assert.equal(JSON.stringify(p),before);
 });
}
test('no replay if the player is over one length behind fifth or only lower ranks are close',()=>{
 const p=replay([[1,100],[2,103],[3,106],[4,109],[5,112],[6,115],[7,115.3]]);
 assert.equal(ctx.cinema(p,[1]),null);assert.equal(ctx.cinema(p,[6]),null);
 assert.equal(ctx.cinema(replay([[1,100],[2,101.29]]),[2]),null);
 assert.equal(ctx.cinema(replay([[1,100],[2,103],[3,106],[4,109],[5,109.4]]),null,3),null);
 assert.equal(ctx.cinema(replay([[1,100],[2,100.3],[3,106]]),[3]),null);
});
function nationalGame(times){
 const roster=times.map(([num,t])=>({num})),order=times.map(([num,t])=>({num,time:t/180})).sort((a,b)=>a.time-b.time);
 const durationMs=Math.ceil(Math.max(...times.map(x=>x[1]))/45+4)*45,intervalMs=45;
 const frames=Array.from({length:durationMs/45+1},(_,i)=>times.map(([num,t])=>[100+(i*45-t)*.015,num%5]));
 return {roster,order,frames,durationMs,intervalMs};
}
test('national two distinct contests use shared replay-clock cuts, with exact interpolated crossings',()=>{
 const p=nationalGame([[3,1100],[1,1118],[2,1400],[4,1425],[5,1700]]),before=JSON.stringify(p),photo=V.photo(p.order,p.durationMs,p),r={...p,photo};
 assert.equal(photo.cuts.length,2);assert.deepEqual(photo.cuts.map(x=>x.nums),[[3,1],[2,4]]);
 let at=p.durationMs;
 for(const cut of photo.cuts){
  const elapsed=at+(cut.stop-cut.start)*15+1,f=V.sample(r,elapsed);assert.equal(f.mode,'freeze');
  assert.equal(f.replayTime,cut.stop);assert.ok(Math.abs(f.points[p.roster.findIndex(x=>x.num===cut.nums[0])][0]-100)<1e-8);
  assert.ok(cut.nums.every(n=>f.points[p.roster.findIndex(x=>x.num===n)][0]<=100+1e-8));
  assert.deepEqual(V.sample(r,elapsed),f);
  at+=(cut.stop-cut.start)*15+44*45;
 }
 assert.ok(Math.abs(V.presentationDuration(r)-at)<1e-7);
 assert.equal(V.sample(r,at+.00001).phase,'goal');assert.equal(JSON.stringify(p),before);
});
test('national ordinary replay remains unchanged, and old single-cut replays are compatible',()=>{
 const p=nationalGame([[1,1000],[2,1400],[3,1600],[4,1900],[5,1910]]);
 assert.equal(V.photo(p.order,p.durationMs,p),null);
 const old={...p,photo:{start:775,stop:1000}};
 assert.equal(V.sample(old,p.durationMs+225*15+1).mode,'freeze');
 assert.equal(V.presentationDuration(old),p.durationMs+225*15+44*45);
});
test('national and Dream equivalent crossing times choose the same groups for top-three battles',()=>{
 for(const times of [[[1,100],[2,100.6],[3,105],[4,105.5]],[[1,100],[2,104],[3,104.3],[4,104.6]],[[1,100],[2,103],[3,106],[4,109],[5,109.4]]]){
  const p=replay(times),g=nationalGame(times.map(([n,t])=>[n,t*45])),cn=V.photo(g.order,g.durationMs,g),cd=ctx.cinema(p,null,3);
  assert.equal(JSON.stringify(cn?.cuts.map(x=>x.nums)||[]),JSON.stringify(cd?.cuts.map(x=>x.nums)||[]));
 }
});
test('actual shared painter aligns the contest first finisher nose to the goal even if overall winner is far ahead',()=>{
 const p=replay([[1,110],[2,110.5],[3,100],[4,104]]),c=ctx.cinema(p,[2],5),view=ctx.view(p,c.stop),lead=view.reduce((a,b)=>b.pos>a.pos?b:a);
 assert.equal(c.nums[0],1);assert.equal(lead.num,3);
 const nodes={track:{dataset:{photoReplay:'freeze'},querySelector(){return {}}},raceGround103:{},raceGap103:{},raceDots103:{append(g){nodes[g.id]=g}}};
 const paintCtx={cl,$:id=>nodes[id],course195:()=>({straight:false}),colors:Array(8).fill('#fff'),phaseText140(){},document:{createElementNS(){return {style:{removeProperty(){}},setAttribute(k,v){this[k]=v}}}}};
 const a=source.indexOf('function railTravel195('),b=source.indexOf('const coats196=',a);
 vm.runInNewContext(source.slice(a,b)+';this.paint=paint195',paintCtx);
 paintCtx.paint(view.map(h=>({...h,frame:1,h:{}})),['テスト',0,'条件','芝',1600],lead,'平均');
 const winnerX=Number(nodes.raceHorse103_1.transform.match(/translate\(([^ ]+)/)[1]);
 const playerX=Number(nodes.raceHorse103_2.transform.match(/translate\(([^ ]+)/)[1]);
 assert.ok(Math.abs(winnerX+14-210)<1e-8);assert.ok(playerX+14<210);
 assert.match(nodes.raceGround103.innerHTML,/M210 30v138/);
});
test('actual national engine replay crosses the line in the exact chosen frame for all qualifying cuts',()=>{
 let count=0;
 for(let seed=1;seed<=24;seed++){
  const es=Array.from({length:8},(_,i)=>({uid:'owner'+Math.floor(i/3),horseId:'horse'+i,jockey:i%4,style:'先行',snapshot:{name:'馬'+i,stats:[78,78,78,78,78,78],dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:[],combos:{}}}));
  const g=E.simulate(es,{venue:'東京',surface:'芝',dist:1600,going:'良'},seed,false,1),photo=V.photo(g.order,g.durationMs,g);if(!photo)continue;
  const p={...g,photo};let elapsed=g.durationMs;
  for(const c of photo.cuts){
   const f=V.sample(p,elapsed+(c.stop-c.start)*15+1),idx=g.roster.findIndex(x=>x.num===c.nums[0]);assert.equal(f.mode,'freeze');assert.ok(Math.abs(f.points[idx][0]-100)<1e-7);count++;
   elapsed+=(c.stop-c.start)*15+44*45;
  }
 }
 assert.ok(count>0);
});
