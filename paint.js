// Copyright © 2026 Nankong. 保留所有权利
import * as THREE from 'three';
import {GLTFLoader} from './vendor/viewer-tools.js';
import {studio,disposeObject} from './studio.js';
import {loadVehicle,recolor,paintedFile} from './paint-engine.js?v=hd6';
import {available} from './season.js?v=hd6';
const by=id=>document.getElementById(id);
const ui=document.createElement('dialog');
ui.id='paint';ui.setAttribute('aria-labelledby','paintName');
ui.innerHTML=`
<header><div><small id="paintId"></small><h2 id="paintName">车辆改色</h2></div><button id="paintClose" aria-label="关闭改色">关闭 ×</button></header>
<div class="paint-layout">
<div class="paint-view">
<canvas id="paintCanvas" aria-label="可旋转的三维车身"></canvas>
<div id="paintLoading" role="status">正在载入模型…</div>
<div class="paint-nav"><button id="paintSpin" aria-pressed="false">自动环绕</button><button id="paintHome">回正</button>
<button id="paintCompare" aria-pressed="false">对比原色</button></div>
</div>
<div id="paintControls">
<div class="paint-head"><strong>车漆颜色</strong><button id="paintRemember" title="仅在当前浏览器和站点保存">保存配色</button><button id="paintReset">恢复原色</button></div>
<div id="paintPalette"></div>
<label class="paint-rgb"><input aria-label="自由选色" id="paintColor" type="color" value="#a92336"><input id="paintHex" aria-label="十六进制色值" spellcheck="false" maxlength="7" value="#A92336"><span>自定义</span></label>
<div class="paint-head"><strong>改色区域</strong><button id="paintPick" aria-pressed="false">点选车身</button></div>
<select id="paintTarget" aria-label="改色材质"></select>
<div id="paintTolerance" hidden><label>相近色范围 <input id="paintRange" type="range" min="5" max="180" value="46"></label></div>
<p id="paintHelp"></p>
<div class="paint-tail"><div id="paintStatus" role="status"></div>
<button id="paintSave" disabled>一键下载 GLB</button>
<p id="paintAccess"></p></div>
</div></div>
`;
document.body.append(ui);
const palette={'曜石黑':'#20242A','珍珠白':'#F3F2EA','钛银':'#A6ABB0','石墨灰':'#596066','松石绿':'#228C85','森林绿':'#1B493E','海湾蓝':'#4789B3','深海蓝':'#163766','酒红':'#862039','赛道红':'#D83028','落日橙':'#EE702A','琥珀黄':'#E4AB31'};
const canvas=by('paintCanvas'),save=by('paintSave'),target=by('paintTarget'),color=by('paintColor'),hex=by('paintHex'),status=by('paintStatus'),loading=by('paintLoading');
let active,engine;
const pressed=(id,state)=>by(id).setAttribute('aria-pressed',String(state));
function original(s){
 s.tinted.clear();
 for(const [m,old] of s.materials){if(m.map!==old.map)m.map?.dispose();m.color.copy(old.color);m.map=old.map;m.needsUpdate=true;}
}
function modelData(s){
 return {ids:target.value==='auto'?s.info.selected:[Number(target.value)],color:color.value,sha:s.info.sha,sample:s.sample,tolerance:Number(by('paintRange').value)};
}
function refresh(s){
 const {info:a}=s;
 by('paintTolerance').hidden=!s.sample;
 const ids=modelData(s).ids,tex=a.options.some(o=>ids.includes(o.index)&&o.texture);
 by('paintHelp').textContent=s.pick?'轻点要改色的位置，拖动仍可环绕。':s.sample?'已取样。调低范围可减少相近区域染色。':tex?'这款车使用贴图。可点选车身取色，收窄改色区域。':'拖动旋转，滚轮或双指缩放。可点选局部材质。';
 for(const btn of by('paintPalette').children)btn.setAttribute('aria-pressed',String(s.changed&&btn.dataset.color===color.value));
 pressed('paintCompare',s.compare);pressed('paintPick',s.pick);canvas.style.cursor=s.pick?'crosshair':'grab';
 const live=available(s.n+'.glb');
 save.disabled=!live||s.busy||!s.changed||s.compare||s.blocked;
 save.textContent=!live?'下载已关闭':s.busy?'处理中…':'一键下载改色 GLB';
 by('paintAccess').textContent=live?'原面数 · 限时免费 · 无需登录':'本期下载已关闭。';
}
function tint(value){
 const s=active;if(!s?.root)return;
 color.value=value;hex.value=value.toUpperCase();s.changed=true;s.compare=false;apply(s);
}
function apply(s){
 if(active!==s||!s.root)return;
 s.rev++;const rev=s.rev;
 clearTimeout(s.debounce);s.request?.abort();

 original(s);s.blocked=false;status.textContent='';
 const d=modelData(s),jobs=new Map();s.dirty=true;
 if(s.changed&&!s.compare){
  for(const [m,old] of s.materials){
   if(!d.ids.includes(old.id))continue;
   if(!old.map||s.n==='CL0052'&&old.id===48&&d.ids.length===2){
    m.map=null;m.color.set(d.color);m.needsUpdate=true;
   }else{
    if(!jobs.has(old.id))jobs.set(old.id,[]);
    jobs.get(old.id).push([m,old]);
   }
  }
 }
 if(jobs.size){
  s.blocked=true;status.textContent='正在更新车漆…';s.request=new AbortController();
  s.debounce=setTimeout(async()=>{
   try{
    for(const [index,list] of jobs){
     const blob=await recolor(s,index,d,s.request.signal);
     if(s!==active||rev!==s.rev)return;
     s.tinted.set(index,blob);
     const url=URL.createObjectURL(blob),img=new Image();
     try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
     if(s!==active||rev!==s.rev)return;
     for(const [m,old] of list){
      const map=old.map.clone();map.source=new THREE.Source(img);map.needsUpdate=true;
      m.map=map;
      m.color.set(0xffffff);
      m.needsUpdate=true;
     }
    }
    s.blocked=false;s.dirty=true;status.textContent='';refresh(s);
   }catch(e){if(s===active&&s.rev===rev){status.textContent=(e.message?.startsWith('请选择')?e.message:'贴图改色未完成，请重新选色。');s.blocked=true;refresh(s)}}
  },155);
 }
 if(!s.changed)status.textContent='选择颜色后即可导出。';
 refresh(s);
}
for(const [name,c] of Object.entries(palette)){
 const b=document.createElement('button');b.title=name;b.setAttribute('aria-label',name);b.dataset.color=c.toLowerCase();b.style.background=c;b.onclick=()=>tint(c);by('paintPalette').append(b);
}
function home(s){s.dirty=true;if(s.root)engine.show(s.root,{direction:s.direction||[1.55,.76,2.1],background:'#dfe2db',margin:1.12});}
function spin(s,on){s.spin=on;engine.setOrbit(on);pressed('paintSpin',on);by('paintSpin').textContent=on?'暂停环绕':'自动环绕'}
by('paintHome').onclick=()=>{if(active?.root)home(active)};
by('paintSpin').onclick=()=>{if(active?.root)spin(active,!active.spin)};
by('paintClose').onclick=()=>ui.close();
export function closePaint(){if(ui.open)ui.close()}
by('paintRemember').onclick=()=>{
 const s=active;if(!s?.root)return;
 try{
  if(!s.changed){
   localStorage.removeItem(s.storage);localStorage.removeItem('world.paint.'+s.n);status.textContent='已清除保存的配色。';return
  }
  const d=modelData(s),sample=d.sample?'#'+d.sample.map(i=>i.toString(16).padStart(2,'0')).join(''):'#000000';
  localStorage.setItem(s.storage,JSON.stringify({material:target.value,tinted:true,tone:d.color,picked:!!s.sample,sample,tolerance:d.tolerance}));
  if(target.value==='auto'){localStorage.setItem('world.paint.'+s.n,d.color);status.textContent='已保存。车辆试色页也会沿用此色。'}
  else status.textContent='局部配色已保留在本浏览器。';
 }catch{status.textContent='浏览器无法保存，可继续改色。'}
};
by('paintCompare').onclick=()=>{if(!active?.changed)return;active.compare=!active.compare;apply(active)};
by('paintPick').onclick=()=>{const s=active;if(!s?.root)return;s.pick=!s.pick;spin(s,false);refresh(s)};
by('paintReset').onclick=()=>{const s=active;if(!s?.root)return;s.changed=s.pick=s.compare=false;s.sample=null;target.value='auto';color.value='#a92336';hex.value='#A92336';apply(s)};
color.oninput=()=>tint(color.value);
hex.oninput=()=>{const v=hex.value.trim().replace(/^#/,'');if(/^[a-f0-9]{6}$/i.test(v))tint('#'+v)};
hex.onchange=()=>{if(hex.value.toLowerCase()!==color.value){hex.value=color.value.toUpperCase();status.textContent='请输入六位十六进制颜色。'}};
target.onchange=()=>{active.sample=null;active.pick=false;apply(active)};
by('paintRange').oninput=()=>apply(active);
let down;
canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
canvas.addEventListener('pointerup',e=>{
 const s=active;if(!s?.pick||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
 const hit=engine.pick(e.clientX,e.clientY);if(!hit)return;
 const mat=Array.isArray(hit.object.material)?hit.object.material[hit.face.materialIndex]:hit.object.material;
 const old=s.materials.get(mat);if(!old)return;
 target.value=String(old.id);s.sample=null;
 if(old.map&&hit.uv){
  const uv=old.map.transformUv(hit.uv.clone()),img=old.map.image;
  const c=document.createElement('canvas');c.width=c.height=1;const ctx=c.getContext('2d');
  ctx.drawImage(img,Math.floor(uv.x*(img.width-1)),Math.floor(uv.y*(img.height-1)),1,1,0,0,1,1);
  s.sample=[...ctx.getImageData(0,0,1,1).data].slice(0,3);
 }
 s.pick=false;apply(s);
});
async function exportGLB(s,d){
 if(active!==s)return;
 s.busy=true;refresh(s);
 try{
  const blob=paintedFile(s,d);
  if(s!==active)return;
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.download=s.n+'-'+d.color.slice(1)+'.glb';a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  status.textContent='已生成 '+a.download;
 }finally{if(s===active){s.busy=false;refresh(s)}}
}
save.onclick=async()=>{
 const s=active;if(!s?.root||save.disabled)return;
 if(!available(s.n+'.glb')){refresh(s);return}
 try{await exportGLB(s,modelData(s))}catch(e){if(s===active)status.textContent=e.message}
};
ui.addEventListener('close',()=>{
 const s=active;if(!s)return;active=null;
 s.request?.abort();clearTimeout(s.debounce);cancelAnimationFrame(s.frame);
 s.load.abort();s.tinted.clear();
 if(s.root){original(s);engine?.clear();disposeObject(s.root)}
 engine?.setOrbit(false);s.closed?.();
});
document.addEventListener('release-change',()=>{if(active&&!available(active.n+'.glb'))closePaint()});
export async function openPaint(n,closed){
 if(active||!available(n+'.glb'))return;
 const s=active={n,closed,materials:new Map(),tinted:new Map(),load:new AbortController(),rev:0,sample:null};
 by('paintId').textContent=n+'  /  车漆编辑';by('paintName').textContent='加载中…';
 ui.showModal();loading.hidden=false;loading.textContent='正在载入模型…';save.disabled=true;save.textContent='载入中…';target.replaceChildren();by('paintHelp').textContent='';by('paintTolerance').hidden=true;
 by('paintControls').inert=true;canvas.style.visibility='hidden';status.textContent='';by('paintAccess').textContent='';
 try{
  const payload=await loadVehicle(n,(profile,percentage)=>{
   if(s!==active)return;
   by('paintName').textContent=profile.name;
   loading.textContent=percentage===100?'正在准备三维视图…':'载入原面数模型 · '+(profile.bytes/1e6).toFixed(1)+' MB · '+percentage+'%';
  },s.load.signal);
  if(s!==active)return;
  Object.assign(s,payload);
  const {info,buf}=payload;
  if(info.homeView===2)s.direction=[1.55,.76,-2.1];
  engine??=studio(canvas,{interactive:true});spin(s,false);
  by('paintId').textContent=n+'  /  原面数 · '+info.triangles.toLocaleString()+' 三角面';
  const loader=new GLTFLoader();
  const model=await loader.parseAsync(buf,'');await engine.environmentReady;
  if(s!==active){disposeObject(model.scene);return}
  s.root=model.scene;
  s.root.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material)){
   const id=model.parser.associations.get(m)?.materials;
   if(id!=null)s.materials.set(m,{color:m.color.clone(),map:m.map,id});
  }});
  const matched=new Set([...s.materials.values()].map(x=>x.id));
  if(!info.selected.every(i=>matched.has(i)))throw Error('无法匹配车漆材质。');
  target.replaceChildren(new Option('默认涂装 · '+(info.selected.length>1?info.selected.length+' 个漆面材质':'主体漆面'),'auto'));
  for(const o of info.options)if(matched.has(o.index))target.add(new Option((o.index+1)+' · '+o.label,String(o.index)));
  by('paintRange').value=46;by('paintControls').inert=false;
  canvas.style.visibility='visible';loading.hidden=true;home(s);
  by('paintReset').click();
  s.storage='cgw.edit.v1.'+n+'.'+info.sha.slice(0,16);
  let stored;
  try{
   stored=JSON.parse(localStorage.getItem(s.storage));
   const shared=localStorage.getItem('world.paint.'+s.n);
   if((!stored||stored.material==='auto')&&/^#[a-f0-9]{6}$/i.test(shared))stored={material:'auto',tinted:true,tone:shared};
  }catch{}
  if(stored?.tinted){
   const slot=stored.material||'auto';
   if([...target.options].some(o=>o.value===slot))target.value=slot;
   if(stored.picked&&target.value!=='auto'&&/^#[a-f0-9]{6}$/i.test(stored.sample))s.sample=stored.sample.slice(1).match(/../g).map(x=>parseInt(x,16));
   by('paintRange').value=Number.isInteger(stored.tolerance)?stored.tolerance:46;
   tint(/^#[a-f0-9]{6}$/i.test(stored.tone)?stored.tone:'#862039');
  }
  let last=0;
  function draw(now){
   if(s!==active)return;
   const w=Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2)),h=Math.round(canvas.clientHeight*Math.min(devicePixelRatio,2));
   if(canvas.width!==w||canvas.height!==h){engine.resize(Math.max(1,w),Math.max(1,h));s.dirty=true}
   engine.draw(Math.min(.05,(now-last)/1000),s.dirty||s.spin);s.dirty=false;last=now;s.frame=requestAnimationFrame(draw);
  }
  s.frame=requestAnimationFrame(draw);
 }catch(e){if(s===active){
  s.load.abort();loading.hidden=false;
  loading.textContent=/[一-龥]/.test(e.message)?e.message:'三维视图未能打开。请确认浏览器支持 WebGL 2，或直接下载成品。';
  const retry=document.createElement('button');retry.textContent='重试';retry.id='paintRetry';
  retry.onclick=()=>{s.closed=null;ui.addEventListener('close',()=>openPaint(n,closed),{once:true});ui.close()};
  loading.append(document.createElement('br'),retry);
  by('paintName').textContent=s.info?.name||'暂时无法编辑';
 }}
}
