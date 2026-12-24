'use strict';
// Test the actual shared local/Dream/friend replay functions without mutating race results.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../../index.html'),'utf8');
const start=source.indexOf('function replayClock1021('),end=source.indexOf('function cinemaAudio137(',start);
const cl=(v,a,b)=>Math.min(b,Math.max(a,v)),ctx={cl};
vm.runInNewContext(source.slice(start,end)+';this.cinema=cinema137;this.time=cinemaTime137;this.view=view067',ctx);
function replay(times){
 // Intentionally not sorted by arrival. The underlying race order remains untouched.
 const xs=times.map(([num,finish,displayFinish067])=>({num,finish,displayFinish067,velocity:16,lane:num%5}));
 const frames=Array.from({length:Math.ceil(Math.max(...xs.map(h=>h.finish)))+1},(_,t)=>xs.map(h=>[Math.min(100,t/h.finish*100),h.lane]));
 return {xs,frames,end:Math.ceil(Math.max(...xs.map(h=>h.displayFinish067)))+14,d:1600};
}
for(const [name,times,nums,winner] of [
 ['player second by a head',[[1,100.4,100.4],[2,100,100],[3,105,105]],[1],2],
 ['player first',[[2,100.4,100.4],[1,100,100],[3,105,105]],[1],1],
 ['close lower placing does not stop after the winner already passed',[[1,103.4,103.4],[2,100,100],[3,103,103],[4,105,105]],[1],2],
 ['friend race: NPC first, both player horses close',[[1,100.4,100.4],[2,100.55,100.55],[3,100,100]],[1,2],3],
 ['Dream race: selected horse behind',[[3,100,100],[1,100.3,100.3],[2,107,107]],[1],3],
 ['exact dead heat',[[2,100,100],[1,100,100],[3,105,105]],[1],2]
]){
 test('photo finish '+name,()=>{
  const p=replay(times),before=JSON.stringify(p),cin=ctx.cinema(p,nums),w=p.xs.find(x=>x.num===winner);
  assert.ok(cin);assert.equal(cin.stop,w.displayFinish067);
  assert.equal(cin.start,Math.max(0,cin.stop-5));assert.equal(cin.slow,15);assert.equal(cin.hold,34);
  const at=p.end+(cin.stop-cin.start)*cin.slow;
  const freeze=ctx.time(p,cin,at+1);assert.equal(freeze.mode,'freeze');assert.equal(freeze.t,cin.stop);
  const view=ctx.view(p,freeze.t),leader=view.find(x=>x.num===winner);
  assert.ok(Math.abs(leader.pos-100)<1e-8);
  assert.ok(view.every(x=>x.pos<=100+1e-8),'no horse already past the goal line');
  // Continue normally after the freeze, and never modify the source data.
  assert.equal(ctx.time(p,cin,at+cin.hold+1).mode,'runout');
  assert.equal(ctx.time(p,cin,at+cin.hold+10).done,true);
  assert.equal(JSON.stringify(p),before);
 });
}
test('photo replay still does not trigger for an isolated player or a close runner outside top five',()=>{
 const p=replay([[1,100,100],[2,103,103],[3,106,106],[4,109,109],[5,112,112],[6,115,115],[7,115.3,115.3]]);
 assert.equal(ctx.cinema(p,[1]),null);
 assert.equal(ctx.cinema(p,[6]),null);
});
