'use strict';
// Controlled offline tactical calibration. No production data, network, or Firebase.
// Defaults: fresh validation seeds and pace-compatible fields; set TS_SOURCE to compare a previous release.
const fs=require('node:fs'),path=require('node:path');
const source=process.env.TS_SOURCE||path.join(__dirname,'../../index.html');
const base=fs.readFileSync(source,'utf8');
const slice=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+1));
const seedStart=+(process.env.SEED_START||900001),reps=+(process.env.REPS||4);
const candidate=path.basename(source);
const code=slice(base,'function course195(','// The horse camera zoom')+slice(base,'const courseBase065=course195','function winsVenue065')+slice(base,'function weight109(','function cap109')+slice(base,'function surfaceLevel45(','function surfaceFit45')+slice(base,'function kickShift75(','// The displayed gap')+slice(base,'function pace115(','function bonusXP115');
const race=new Function(code+String.raw`
 const styles=['逃げ','先行','差し','追込'],cl=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+(b-a)*Math.random(),raceForm115=1.25;
 let seed=1;const savedRandom=Math.random;
 function reset(n){seed=n;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
 let s;
 return (cfg,kind,n)=>{try{
 reset(n);
 const [d,style,st,acc,pace,venue,going,level=80]=cfg;
 const stats=[level,st,acc,level,level,level];
 s={age:4,stats,dist:d,surface:'芝',adapt:0,skills:[]};
 const r=['試験',0,'GI','芝',d,3,0,0,null,venue],f={going};
 let fieldStyles=Array.from({length:7},(_,i)=>styles[(i+1+Math.floor(n%4))%4]);
 if(cfg[8]){
  const e=pace==='ハイ'?2+(n%2):pace==='平均'?1:(style==='逃げ'?1:0);
  const a=pace==='ハイ'?2:pace==='平均'?2:pace==='スロー'&&style==='逃げ'?0:1;
  const eOther=Math.max(0,e-(style==='逃げ'?1:0)),aOther=Math.max(0,a-(style==='先行'?1:0));
  fieldStyles=[...Array(eOther).fill('逃げ'),...Array(aOther).fill('先行'),...Array.from({length:7-eOther-aOther},(_,i)=>i%2?'追込':'差し')];
  for(let i=fieldStyles.length-1;i>0;i--){let j=Math.floor((Math.sin((i+1)*(n+31))*10000%1+1)%1*(i+1));[fieldStyles[i],fieldStyles[j]]=[fieldStyles[j],fieldStyles[i]]}
  if(pace115([style,...fieldStyles],()=>.5)!==pace)throw Error('pace mismatch: '+JSON.stringify([pace,style,fieldStyles]));
 }
 const xs=Array.from({length:8},(_,i)=>{const a=i?Array.from({length:6},()=>level+rnd(-10,10)):stats;
 return {num:i+1,frame:i+1,h:i?{age:4,dist:d,surface:'芝',skills:[],id:i}:null,style:i?fieldStyles[i-1]:style,base:a.reduce((p,q)=>p+q,0)/6+(i?0:3),abilities:a,judge:i?0:3,finish:null,pos:0,lane:i%5,kick75:i?'auto':kind};});
 let tick=0;while(xs.some(x=>x.finish===null)&&tick<2000)step195(xs,r,f,pace,++tick);
 const h=xs[0];if(h.finish===null)throw Error('unfinished');
 return {rank:1+xs.filter(x=>x.finish<h.finish).length,time:h.finish*.25,reserve:h.reserve};
 }finally{Math.random=savedRandom}};
`)();
const modes=['auto','early','late'], agg={}, scenarios={}, details=[];
const distances=process.env.QUICK!=='1'?[1200,1800,2400,3000]:[1200,2400];
const profiles=process.env.QUICK!=='1'?[[55,65,65],[58,105,80],[75,75,75],[95,75,85],[105,65,80],[95,105,90],[80,115,90]]:[[58,105,80],[78,78,80],[105,65,80],[98,100,80]];
for(const d of distances)for(const style of ['逃げ','先行','差し','追込'])for(const [st,acc,level] of profiles)for(const pace of ['平均','ハイ','スロー']){
 let sr=Object.fromEntries(modes.map(k=>[k,{n:0,w:0,r:0,t:0,delta:0,res:0}]));
 for(let n=1;n<=reps;n++){
  const rr=modes.map(k=>race([d,style,st,acc,pace,d>=2400?'京都':'中山','良',level,process.env.NATURAL!=='0'],k,seedStart+n*8191+123456));
  for(let i=0;i<3;i++){const k=modes[i],o=sr[k],r=rr[i];o.n++;o.w+=r.rank===1;o.r+=r.rank;o.t+=r.time;o.delta+=r.time-rr[0].time;o.res+=r.reserve}
 }
 const win=modes.slice().sort((a,b)=>sr[a].t-sr[b].t)[0],keys=['all',pace,pace+'/'+st,pace+'/'+style,String(st),String(d),d+'/'+pace];
 details.push({d,style,st,acc,level,pace,sr,win});
 for(const g of keys){scenarios[g]??={auto:0,early:0,late:0};scenarios[g][win]++;for(const k of modes){const o=(agg[g+'|'+k]??={n:0,w:0,r:0,t:0,delta:0,res:0});for(const p in o)o[p]+=sr[k][p]}}
}
console.log(JSON.stringify({candidate,reps,seedStart,total:details.length*reps*3,agg,scenarios,details}));
