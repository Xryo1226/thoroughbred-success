'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)+1));
const C=new Function('const blue065=["a","b","c","d","e","f","g","h"],names=["a","b","c","d","e","f"];function log(){};function surfaceLevel45(h){return h.surfaceLevel||0};let s;function limit(i){return limit75(s,i)};'+slice('function balance75(','const riderRanks75=')+slice('function closeMargin75(','// Photo replay')+slice('function margin067(','gap198=')+';return {balance75,initHorse75,ageHorse75,growth75,statCost75,limit75,blueMax75,blueCount75,extraMax75,surfaceMax75,closeMargin75,margin067,raceGain75}')();
test('only newly marked regular horses use new growth and tighter costs',()=>{
 const old={stats:[65,65,65,65,65,65],age:5,w:1,practice:false};
 assert.equal(C.balance75(old),false);assert.equal(C.balance75({...old,balance75:true,practice:true}),false);assert.equal(C.statCost75(old,95),45);assert.equal(C.raceGain75(old),1);assert.equal(C.blueMax75(old),Infinity);
});
test('individual ceilings, rare talents and each age curve remain valid',()=>{
 for(let t=0;t<6;t++)for(const growth of ['超早熟','早熟','普通','晩成','超晩成']){
  let h={talent:t,growth,age:2,w:21,dist:1600,stats:Array(6).fill(40),surface:'芝'};
  C.initHorse75(h,()=>.5);assert.equal(h.balance75,true);
  assert.equal(h.caps.length,6);assert.ok(new Set(h.caps).size>1);
  assert.ok(h.caps.every((cap,i)=>cap>=h.stats[i]&&cap<=120));
  const peak={...h,age:Math.floor(h.peakAge),w:Math.round((h.peakAge%1)*48)+1};
  const old={...h,age:8,w:48,stats:h.caps.slice()};
  assert.ok(C.growth75(old)<C.growth75(peak));assert.ok(C.statCost75(old,95)>C.statCost75({},95));
  C.ageHorse75(old);assert.ok(old.stats.every((v,i)=>v<=h.caps[i]&&v<=C.limit75(old,i)));
 }
});
test('new skill and adaptation limits do not retroactively reduce legacy',()=>{
 assert.equal(C.blueMax75({balance75:true,talent:0}),4);assert.equal(C.blueMax75({balance75:true,talent:5}),7);assert.equal(C.extraMax75({balance75:true}),5);assert.equal(C.extraMax75({}),10);assert.equal(C.surfaceMax75({balance75:true,talent:2}),3);assert.equal(C.surfaceMax75({balance75:true,talent:5}),4);
});
test('one-length display and replay use same boundary',()=>{
 for(const g of [.01,.1,.18,.24,.28,.29,.32])assert.equal(C.closeMargin75(g),true);
 assert.equal(C.margin067(.18),'クビ');assert.equal(C.margin067(.32),'1馬身');assert.equal(C.closeMargin75(.32001),false);assert.notEqual(C.margin067(.32001),'1馬身');assert.equal(C.margin067(.8),'5馬身');
});
