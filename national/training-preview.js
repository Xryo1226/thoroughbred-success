(()=>{'use strict';
const el=(tag,cls='',txt='')=>{let e=document.createElement(tag);if(cls)e.className=cls;e.textContent=txt;return e},
  add=(p,...nodes)=>{p.append(...nodes);return p},root=document.getElementById('content'),
  q=new URLSearchParams(location.search),uid=q.get('rankDevUid')||'u0',preview=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&q.get('rankPreview')==='1';
const back=document.getElementById('back');back.href='preview.html?rankPreview=1&rankDevUid='+encodeURIComponent(uid);
if(!preview){root.textContent='ローカル専用の開発画面です。';return}
let career=null,busy=false,error='',pending=null;
const requestId=()=>crypto.randomUUID().replaceAll('-','');
async function call(op,data={}){const r=await fetch('/__tsrank_dev/'+op,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid,data})});const json=await r.json();if(!r.ok)throw Error(json.error||'通信エラー');return json}
function button(t,fn,cls=''){let b=el('button',cls,t);b.type='button';b.disabled=busy;b.onclick=fn;return b}
function panel(t){return add(el('section','nr-panel'),el('h2','',t))}
function metric(t,v){return add(el('div','nr-metric'),el('small','',t),el('b','',String(v)))}
async function run(fn){if(busy)return;busy=true;error='';root.querySelectorAll('button').forEach(b=>b.disabled=true);try{career=await fn();pending=null}catch(e){error=e.message;try{career=await call('TrainingState')}catch{}}finally{busy=false;render()}}
function apply(action){if(!career)return;const body={careerId:career.id,sequence:career.sequence,action};const key=JSON.stringify(body);let id=pending?.key===key?pending.id:requestId();pending={key,id};run(()=>call('TrainingApply',{...body,requestId:id}))}
function render(){
 root.replaceChildren();if(error)root.append(el('p','nr-error',error));
 if(!career||career.status==='retired'){
  if(career){const p=panel('引退・認証完了（開発用）');add(p,el('b','',career.horse.name),el('p','train-status','育成操作 '+career.sequence+'件をサーバー記録に保存'),el('p','train-note','C3・CP50・RP1000の開発用引退馬として登録。正式な全国ランキングには出走できません。'));const a=el('a','train-link','全国戦の出走馬を確認する');a.href=back.href;p.append(a);root.append(p)}
  const p=panel('新規育成');const input=el('input');input.maxLength=9;input.placeholder='馬名（9文字以内）';const create=button('サーバーで馬を生成',()=>{const name=input.value.trim();if(!name)return;const key='start:'+name,id=pending?.key===key?pending.id:requestId();pending={key,id};run(()=>call('TrainingStart',{name,requestId:id}))},'nr-primary');input.addEventListener('keydown',e=>{if(e.key==='Enter')create.click()});add(p,input,create,el('p','train-note','現在は調教・休養・能力強化・適性強化・青特／赤特・引退の認証を検証する画面です。本編の全機能は未対応。'));root.append(p);return
 }
 const h=career.horse,summary=panel(h.name+'　'+h.age+'歳 '+h.w+'週');add(summary,el('p','train-status',career.lastResult),add(el('div','nr-metrics'),metric('体力',h.energy),metric('疲労',h.fatigue),metric('健康',h.health)),add(el('div','nr-metrics'),metric('速度XP',h.xp[0]),metric('持久XP',h.xp[1]),metric('精神XP',h.xp[2])),el('p','train-note',h.surface+' '+h.dist+'m / '+h.style+' / 操作No.'+career.sequence+(h.injury?' / 故障・あと'+h.injury+'週':'')));root.append(summary);
 const training=panel('調教・休養'),grid=el('div','train-grid');['坂路','ウッド','併せ馬','プール','精神調教'].forEach((t,i)=>{const b=button(t,()=>apply({type:'train',index:i}));b.disabled=busy||h.energy<15||!!h.injury;grid.append(b)});grid.append(button('休養',()=>apply({type:'rest'})));training.append(grid);root.append(training);
 const ability=panel('能力強化');['スピード','スタミナ','瞬発力','パワー','勝負根性','精神力'].forEach((t,i)=>ability.append(add(el('div','train-stat'),el('span','',t),el('b','',String(h.stats[i])),button('+1',()=>apply({type:'upgrade',index:i,count:1})),button('+5',()=>apply({type:'upgrade',index:i,count:5})))));root.append(ability);
 const apt=panel('適性・特殊能力');add(apt,el('p','train-note','距離 Lv.'+h.adapt+'　脚質 Lv.'+h.mastery+'　馬場 Lv.'+h.surfaceAdapt45),add(el('div','train-grid'),button('距離適性 +1',()=>apply({type:'extra',kind:'adapt'})),button('脚質習熟 +1',()=>apply({type:'extra',kind:'mastery'})),button('馬場適応 +1',()=>apply({type:'surface'}))),el('p','',h.skills.join(' / ')||'所持スキルなし'));
 const select=el('select');select.id='trainSkills';const blue=['右回り○','左回り○','小回り○','大回り○','急坂○','平坦○','洋芝○','道悪○','スタート○','二の脚○','折り合い○','末脚○','持続力○','大舞台○','勝負根性○','内枠○','外枠○','コーナー○'];
 const red=['右回り×','左回り×','小回り×','大回り×','急坂×','平坦×','洋芝×','道悪×','出遅れ癖','掛かり癖','揉まれ弱い','大舞台×','内枠×','外枠×','コーナー×'];
 [...blue.filter(k=>!h.skills.includes(k)&&!h.skills.includes(k.replace('○','×'))),...red.filter(k=>h.skills.includes(k)).map(k=>'克服：'+k)].forEach(k=>{let o=el('option','',k);o.value=k;select.append(o)});add(apt,select,button('習得・克服',()=>{if(select.value)apply({type:'skill',skill:select.value})}));root.append(apt);
 const end=panel('引退');const b=button('引退して開発用全国戦に登録',()=>{if(confirm('開発用の引退馬として登録しますか？'))apply({type:'retire'})},'train-danger');end.append(b);root.append(end)
}
run(()=>call('TrainingState'));
})();
