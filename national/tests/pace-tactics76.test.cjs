'use strict';
const fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)+1));
const f=new Function(slice('function kickShift75(','// The displayed gap')+slice('function pace115(','function bonusXP115')+';return {kickShift75,kickCost75,kickSpeed75,pace115}')();
test('auto and unspecified opponents preserve the previous race equations for every pace',()=>{
 for(const p of ['スロー','平均','ハイ'])for(const k of [undefined,'auto',null])for(let i=0;i<4;i++){
  assert.equal(Math.abs(f.kickShift75(k,i,2400)),0);
  assert.equal(f.kickCost75(k,p),1);
  assert.equal(f.kickSpeed75(k,i,75,75,150,500,50,p),0);
 }
});
test('pace-compatible field counts produce slow, average and high pressure',()=>{
 assert.equal(f.pace115(['先行','差し','差し','差し','追込','追込','追込','追込'],()=>.5),'スロー');
 assert.equal(f.pace115(['逃げ','先行','先行','差し','差し','追込','追込','追込'],()=>.5),'平均');
 assert.equal(f.pace115(['逃げ','逃げ','逃げ','先行','差し','差し','追込','追込'],()=>.5),'ハイ');
});
test('high pace increases early pressure and rewards waiting, while slow pace reverses the timing advantage',()=>{
 for(let i=0;i<4;i++){
  const speed=(k,p,st=80,acc=80)=>f.kickSpeed75(k,i,st,acc,120,500,70,p);
  assert.ok(speed('early','スロー')>speed('early','平均'));
  assert.ok(speed('early','平均')>speed('early','ハイ'));
  assert.ok(speed('late','ハイ')>speed('late','平均'));
  assert.ok(speed('late','平均')>speed('late','スロー'));
  assert.ok(f.kickCost75('early','ハイ')>f.kickCost75('early','スロー'));
  assert.ok(f.kickCost75('late','ハイ')<f.kickCost75('late','スロー'));
  assert.ok(speed('early','ハイ',105,80)>speed('early','ハイ',60,80));
  assert.ok(speed('late','ハイ',80,108)>speed('late','ハイ',80,60));
 }
});
test('all pacing effects finite and bounded even at extreme legitimate abilities',()=>{
 for(const p of ['スロー','平均','ハイ'])for(const k of ['auto','early','late'])for(let i=0;i<4;i++)for(const st of [10,65,120])for(const acc of [10,65,120])for(const reserve of [0,15,100])for(const remaining of [0,100,300,500]){
  const v=f.kickSpeed75(k,i,st,acc,remaining,500,reserve,p);
  assert.ok(Number.isFinite(v));assert.ok(v<=1.5&&v>=-3);
 }
});
