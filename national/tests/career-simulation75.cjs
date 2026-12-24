'use strict';
// Offline calibration using the actual career race step and helpers extracted from index.html.
// No Firebase or user data. Paired seeds, fixed racing fields and identical starting conditions.
const fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)+1));
const impl=slice('function course195(','// The horse camera zoom')+slice('const courseBase065=course195','function winsVenue065')+slice('function weight109(','function cap109')+slice('function surfaceLevel45(','function surfaceFit45')+slice('function kickShift75(','// The displayed gap');
const race=new Function(impl+String.raw`
 const styles=['逃げ','先行','差し','追込'],cl=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+(b-a)*Math.random(),raceForm115=1.25;
 let seed=1;
 const savedRandom=Math.random;
 function reset(n){seed=n;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
 let s;
 return (cfg,kind,n)=>{try{
 reset(n);
 const [d,style,st,acc,pace,venue,going]=cfg;
 const stats=[80,st,acc,76,75,78];
 s={age:4,stats,dist:d,surface:'芝',adapt:0,skills:[]};
 const r=['試験',0,'GI','芝',d,3,0,0,null,venue],f={going};
 const xs=Array.from({length:8},(_,i)=>{const a=i?[80+rnd(-5,5),75+rnd(-10,10),75+rnd(-10,10),76,75,78]:stats;
 return {num:i+1,frame:i+1,h:i?{age:4,dist:d,surface:'芝',skills:[],id:i}:null,style:i?styles[(i+Math.floor(n%4))%4]:style,base:i?a.reduce((p,q)=>p+q,0)/6:80,abilities:a,judge:i?0:3,finish:null,pos:0,lane:i%5,kick75:i?'auto':kind};});
 let tick=0;while(xs.some(x=>x.finish===null)&&tick<2000)step195(xs,r,f,pace,++tick);
 const h=xs[0];return {rank:1+xs.filter(x=>x.finish<h.finish).length,time:h.finish*.25,reserve:h.reserve,kick:h.kickAt};
 }finally{Math.random=savedRandom}};
`)();
if(require.main===module){
const num=+(process.argv[2]||8);let total=0,overall={};
for(const d of [1200,1800,3000])for(const style of ['逃げ','差し','追込','先行'])for(const [st,acc] of [[50,100],[75,75],[105,60]])for(const pace of ['平均','ハイ','スロー']){
 const scores={auto:{wins:0,rank:0,time:0},early:{wins:0,rank:0,time:0},late:{wins:0,rank:0,time:0}};
 for(let n=1;n<=num;n++)for(const k of Object.keys(scores)){
  const result=race([d,style,st,acc,pace,d===3000?'京都':'中山','良'],k,n*991);const v=scores[k];v.wins+=result.rank===1;v.rank+=result.rank;v.time+=result.time;total++;
 }
 const order=Object.keys(scores).sort((a,b)=>scores[a].time-scores[b].time);overall[order[0]]=(overall[order[0]]||0)+1;
 console.log(d,style,st,acc,pace,order[0],Object.fromEntries(Object.entries(scores).map(([k,v])=>[k,[(v.rank/num).toFixed(2),v.wins,(v.time/num).toFixed(3)]])));
}
console.log('TOTAL',total, 'FASTEST scenario counts',JSON.stringify(overall));
}
module.exports={race};
