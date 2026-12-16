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
 host.open();a.equal(host.api.mount({}, {race}),false);a.equal(host.api.mount(child,{race}),true);host.api.mount(child,{race});host.api.frame(child,{});host.api.close(child);a.deepEqual(calls,['mount','frame','close']);
});
