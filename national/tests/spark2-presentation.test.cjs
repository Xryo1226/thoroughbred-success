'use strict';
const test=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),E=require('../functions/race-engine.cjs'),V=require('../spark2-race-view.js'),{createView}=require('../spark2-presentation.js'),{createHost}=require('../spark2-host.js');
const race={id:'test',kind:'ordinary',class:'C3',condition:{venue:'東京',surface:'芝',dist:1600,going:'良'}};
function entries(n,combo=0){return Array.from({length:n},(_,i)=>({uid:'owner'+Math.floor(i/3),horseId:'horse'+i,jockey:0,style:'先行',snapshot:{name:'馬'+i,stats:[78,78,78,78,78,78],dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:['末脚○'],combos:i===0?{'0':combo}:{}}}))}
test('canonical simulation is reproducible, all field sizes; combo rating changes race performance',()=>{
 for(const n of [6,8,10,12,15,18]){
  const es=entries(n),game=E.simulate(es,race.condition,12345,false),again=E.simulate(es,race.condition,12345,false);
  a.deepEqual(game,again);a.equal(game.order.length,n);a.equal(new Set(game.order.map(x=>x.num)).size,n);
  const replay={...game,photo:V.photo(game.order,game.durationMs)};
  a.equal(V.sample(replay,-2000).phase,'pre');a.equal(V.sample(replay,V.presentationDuration(replay)).phase,'goal');
  a.deepEqual(V.sample(replay,2000),V.sample(replay,2000));
 }
 let untrained=E.simulate(entries(6),race.condition,444,false),trained=E.simulate(entries(6,100),race.condition,444,false);
 a.notDeepEqual(trained.frames,untrained.frames);a.ok(trained.order.find(x=>x.horseId==='horse0').time<=untrained.order.find(x=>x.horseId==='horse0').time)
});
test('photo finish uses a shared replay clock, never recalculates results',()=>{
 const p={durationMs:1000,intervalMs:500,frames:[[[0,1]],[[50,1]],[[103,1]]],photo:{start:500,stop:725}};
 a.equal(V.sample(p,1001).mode,'slow');a.equal(V.sample(p,4400).mode,'freeze');a.equal(V.sample(p,6000).mode,'runout');a.equal(V.sample(p,V.presentationDuration(p)).phase,'goal');
 a.equal(V.photo([{time:10},{time:11}],2000),null);
});
test('archive combos are persisted and bounded rather than discarded',()=>{
 const s=fs.readFileSync(require.resolve('../spark2-client.js'),'utf8'),stub={window:{TSSparkCore:{hash32:()=>1},TSSparkEngine:E},document:{getElementById:()=>({})},localStorage:{getItem:()=>JSON.stringify({archive:[{name:'愛馬',stats:Array(6).fill(90),surface:'芝',dist:1600,style:'先行',combos:{'0':12,'3':105,'42':99,'bad':4}}]})}};
 vm.runInNewContext(s.replace("$('retry').onclick=start;start();","$('retry').onclick=start;window.testSource=source;"),stub);
 const h=stub.window.testSource()[0];a.deepEqual(JSON.parse(JSON.stringify(h.snapshot.combos)),{'0':12,'3':100});
});
test('presentation adapter uses actual renderer interface, shows all owned horses and restores game DOM',()=>{
 const all=[],doc={createElement(tag){const e={tag,style:{},dataset:{},children:[],setAttribute(){},append(...xs){this.children.push(...xs);xs.forEach(x=>x.parent=this)},remove(){this.removed=true;this.parent?.children.splice(this.parent.children.indexOf(this),1)}};all.push(e);return e},getElementById(id){return all.find(x=>x.id===id&&!x.removed)}};
 doc.body=doc.createElement('body');const old=doc.createElement('div');old.id='racebox';doc.body.append(old);
 const game=E.simulate(entries(6),race.condition,444,false),calls=[],replay={...game,photo:null};
 const v=createView({doc,paint:(xs,r,lead,pace)=>calls.push({xs,r,lead,pace}),phaseText:()=>{},cinemaLabel:()=>{},cinemaAudio:()=>{},sound:()=>{},music:()=>{},recover:()=>{}},{race,replay,uid:'owner0'});
 a.equal(old.id,'tsNationalPark58_racebox');
 v.update(V.sample(replay,-9000));v.update(V.sample(replay,-1000));v.update(V.sample(replay,1000));a.equal(calls.length,1);a.equal(calls[0].xs.filter(x=>x.nationalOwn).length,3);a.equal(calls[0].r[9],'東京');
 v.close();a.equal(old.id,'racebox');a.equal(doc.getElementById('raceLayer106'),undefined);
});
test('only owning frame mounts a race view, unmount on browser back',()=>{
 const child={},events={},frame={contentWindow:child,style:{},setAttribute(){},remove(){}},calls=[];
 const win={location:{href:'index.html'},history:{state:null,pushState(s){this.state=s},back(){this.state=null;events.popstate()}},addEventListener(k,f){events[k]=f}};
 const doc={getElementById:()=>null,createElement:()=>frame,body:{append(){}}};
 const host=createHost({win,doc,music(){},recover(){},sound(){},createRaceView(){calls.push('mount');return{update(){calls.push('frame')},close(){calls.push('close')}}}});
 host.open();a.equal(host.api.mount({}, {race}),false);a.equal(host.api.mount(child,{race}),true);host.api.mount(child,{race});a.equal(frame.style.visibility,'hidden');host.api.frame(child,{});host.api.close(child);a.equal(frame.style.visibility,'');a.deepEqual(calls,['mount','frame','close']);
});
test('45ms full-resolution replay preserves 135ms race settlement and all official results',()=>{
 const window={};vm.runInNewContext(fs.readFileSync(require.resolve('../spark-engine.js'),'utf8'),{window});
 for(const n of [6,8,10,12,15,18]){
  for(const [condition,special] of [[race.condition,false],[{venue:'園田',surface:'ダート',dist:1870,going:'重'},true]]){
   const es=entries(n,15),seed=1000+n;
   const old=E.simulate(es,condition,seed,special),full=E.simulate(es,condition,seed,special,1);
   a.equal(old.intervalMs,135);a.equal(full.intervalMs,45);a.equal(full.durationMs,old.durationMs);a.equal(full.frames.length,1+full.durationMs/45);
   a.equal(full.frames.length,3*(old.frames.length-1)+1);
   a.deepEqual(full.order,old.order);a.deepEqual(full.roster,old.roster);a.equal(full.pace,old.pace);
   // Every formerly sampled point is still on the exact same trajectory.
   old.frames.forEach((points,i)=>points.forEach(([pos,lane],j)=>{
     const [p,l]=full.frames[i*3][j];a.equal(Math.round(Math.min(104,p)*100)/100,pos);a.equal(l,lane)
   }));
   a.equal(JSON.stringify(window.TSSparkEngine.simulate(es,condition,seed,special,1)),JSON.stringify(full));
  }
 }
});
test('linear interpolation also smooths lane changes and preserves exact sampled positions',()=>{
 const replay={durationMs:90,intervalMs:45,frames:[[[0,1]],[[10,3]],[[20,4]]],photo:null};
 a.deepEqual(V.sample(replay,22.5).points,[[5,2]]);
 a.deepEqual(V.sample(replay,45).points,[[10,3]]);
 a.deepEqual(V.sample(replay,90).points,[[20,4]]);
});
test('national screen draws up to 60fps from its monotonic server-adjusted replay clock',()=>{
 const all=[],doc={createElement(tag){const e={tag,style:{},dataset:{},children:[],setAttribute(){},append(...xs){this.children.push(...xs);xs.forEach(x=>x.parent=this)},remove(){this.removed=true;this.parent?.children.splice(this.parent.children.indexOf(this),1)}};all.push(e);return e},getElementById(id){return all.find(x=>x.id===id&&!x.removed)}};
 doc.body=doc.createElement('body');
 const game=E.simulate(entries(6),race.condition,444,false,1),replay={...game,photo:null};
 let clock=0,callback=null,cleared=0,paints=0,goals=0;
 const view=createView({doc,paint(){paints++},phaseText(){},cinemaLabel(){},cinemaAudio(){},sound(){},music(){},recover(){},sample:V.sample,now:()=>clock,monotonic:()=>clock,raf(fn){callback=fn;return 17},caf(id){a.equal(id,17);cleared++}},{race:{...race,startAt:0},replay,uid:'owner0',onGoal:()=>goals++});
 a.equal(paints,1);clock=8.33;callback(clock);a.equal(paints,1);clock=16.67;callback(clock);a.equal(paints,2);clock=33.33;callback(clock);a.equal(paints,3);
 clock=replay.durationMs;callback(clock);a.equal(goals,1);view.close();a.equal(cleared,0);
 const other=createView({doc,paint(){},phaseText(){},cinemaLabel(){},cinemaAudio(){},sound(){},music(){},recover(){},sample:V.sample,now:()=>clock,monotonic:()=>clock,raf(fn){callback=fn;return 17},caf(id){a.equal(id,17);cleared++}},{race:{...race,startAt:clock},replay,uid:'owner0'});other.close();a.equal(cleared,1);
});
test('SVG background reuses four paths, ignores camera zoom jumps, and only moves for actual travel',()=>{
 const {ground,infoDue}=require('../spark2-smooth.js');let created=0;const doc={createElementNS(){created++;return {attrs:{},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v}}}};
 const node={ownerDocument:doc,children:[],replaceChildren(){this.children=[]},append(x){this.children.push(x)}};
 const frame={bend:()=>0,leadX:310,leadM:900,scale:4,goalX:400,surface:'芝',replaying:false};
 ground(node,frame);a.equal(created,4);const marks=node.children[2].attrs.d;
 ground(node,{...frame,scale:2});a.equal(created,4);a.equal(node.children[2].attrs.d,marks);
 ground(node,{...frame,leadM:904,scale:2});a.equal(created,4);a.notEqual(node.children[2].attrs.d,marks);
 ground(node,{...frame,leadM:906,scale:2,goalX:300});a.equal(node.children[3].attrs.d,'M300 30v138');
 a.equal(infoDue(node,0,''),true);a.equal(infoDue(node,16,''),false);a.equal(infoDue(node,45,''),true);a.equal(infoDue(node,46,'slow'),true);
});
test('existing main trainer name is preferred, legacy nickname remains a fallback, and only first entry needs input',async()=>{
 const s=fs.readFileSync(require.resolve('../spark2-client.js'),'utf8'),values={'ts-trainer-name26':'本編名','ts-rank-spark-name':'旧全国名'},elements=new Map(),store={getItem:k=>values[k]||null,setItem:(k,v)=>values[k]=v};let opens=0,reads=0;
 const stub={window:{TSSparkCore:{},TSSparkEngine:E,tsRankOpen(){opens++}},document:{getElementById(id){if(!elements.has(id))elements.set(id,{});return elements.get(id)}},localStorage:store};
 vm.runInNewContext(s.replace("$('retry').onclick=start;start();","$('retry').onclick=start;Object.assign(window,{resolveName,openWithName,validName});"),stub);
 const get=async()=>{reads++;return '登録プロフィール'};
 a.equal(await stub.window.resolveName(store,get),'本編名');a.equal(reads,0);
 delete values['ts-trainer-name26'];a.equal(await stub.window.resolveName(store,get),'登録プロフィール');a.equal(reads,1);
 a.equal(await stub.window.resolveName(store,async()=>{throw Error('connection')}),'旧全国名');
 delete values['ts-rank-spark-name'];a.equal(await stub.window.resolveName(store,async()=>null),'');
 a.equal(stub.window.validName('a'),'');stub.window.openWithName('初回名',true);stub.window.openWithName('初回名',true);a.equal(opens,1);a.equal(values['ts-trainer-name26'],'初回名');a.equal(values['ts-rank-spark-name'],'初回名');
});
