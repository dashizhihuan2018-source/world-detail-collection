// Copyright © 2026 Nankong. 保留所有权利
import {available,ended,files,missing,setSeason} from './season.js?v=hd6';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(n,cl='')=>'<svg aria-hidden="true" class="'+cl+'"><use href="#sym-'+n+'"/></svg>';
const cc='https://github.com/dashizhihuan2018-source/world-detail-collection/blob/main/CREDITS.md';
const number=x=>x.toLocaleString('zh-CN');
const size=x=>x>=1e6?(x/1e6).toFixed(x>100e6?0:1)+' MB':Math.ceil(x/1e3)+' KB';
const pad=i=>String(i).padStart(2,'0');
const categories={vehicles:'车辆',people:'人物',trees:'植被',buildings:'建筑',animals:'动物',props:'配景',roads:'道路地形',water:'水体',weather:'天气'};
const maps={vehicles:'world-vehicle-studio',trees:'world-plant-atlas',buildings:'world-building-atlas'};
const notes={linjian:'按现场用途选取停车与车辆、来访与通勤、现场绿化三组模型。',housing:'涵盖住宅建筑、庭院、通勤和室内配景。另有 24 套 PBR 材质与 4 份环境光。',seu:'东南大学场景选用的建筑配景与人物参考。',tuisi:'园林植物与退思园试配材质。',hangzhou:'以杭州的建筑、气候、水岸和城市生活为线索选材。部分车辆用于虚拟布景。'};
const heroIDs=['CL0082','CL0052','CL0098','CL0095'];
const curated=['CL0082','JZ0001','SM0049','RW0001','DW0021','PJ0015','TQ0011','CL0052','ST0005','SM0054','JZ0037','DL0027','CL0098','RW0011','SM0002','DW0025','CL0021','TQ0006','PJ0013','CL0095','ST0013','DL0034','JZ0085','DW0023'];
const fixedBase=new URL('./',location.href);
const valid=n=>/^[A-Z]{2}\d{4}$/.test(n);
const detail=$('detail'),limit=24;
let assets=[],byId=new Map(),groups={},extras=[],hero=0,curGroup='',curCategory='',curPage=1,q='',order='chosen',current='',photo=0,fileFilter='',editor,editSeq=0,notifyId,shown='',flags=null;
const phaseLabel=()=>ended()?'本期限免已结束':available()?'限免一年':'下载准备中';
const preview=n=>{const a=byId.get(n);return new URL('../'+(a?(maps[a.category]||'world-field-guide'):'code-generated-world')+'/?asset='+encodeURIComponent(n)+'&view=3d#library',fixedBase).href};
const cardImage=(n,i=0)=>'images/'+n+'-'+i+'.webp';
const formatCount=r=>r.triangles?number(r.triangles)+' 三角面':'体积密度场';
const browse=()=>$('library').scrollIntoView({behavior:'instant'});
function tell(msg){clearTimeout(notifyId);$('toast').hidden=false;$('toast').textContent=msg;notifyId=setTimeout(()=>$('toast').hidden=true,3200)}
function downloadTag(k,label,css,alt=''){
 return available(k)?'<a class="'+css+'" data-file="'+esc(k)+'" href="'+files+encodeURIComponent(k)+'" download="'+esc(k)+'" aria-label="'+esc(alt||label)+'">'+icon('get')+esc(label)+'</a>':'';
}
function paintTag(n,cl='cardPaint'){
 return available(n+'.glb')?'<button data-paint="'+n+'" class="'+cl+'" aria-label="给 '+n+' 改车漆">'+icon('paint')+'改车漆</button>':'';
}
function feature(step=0){
 const ids=heroIDs.filter(n=>byId.has(n)&&!missing(byId.get(n).file));
 $('stage').disabled=ids.length===0;
 if(!ids.length){$('startPaint').hidden=true;return}
 hero=(hero+step+ids.length)%ids.length;
 const n=ids[hero],a=byId.get(n);
 $('stage').dataset.detail=n;$('stage').setAttribute('aria-label','查看'+a.name);
 $('featureImg').src=cardImage(n);$('featureImg').alt=a.name;
 $('plate').textContent=n;$('subject').textContent=a.name;
 $('caption').textContent=formatCount(a);$('pos').textContent=pad(hero+1)+' / '+pad(ids.length);
 $('startPaint').dataset.paint=n;$('startPaint').hidden=!available(a.file);
}
function front(){
 $('phase').textContent=phaseLabel();$('calendar').textContent=ended()?'本期下载入口已关闭':'至 2027 年 12 月 30 日';
 $('infoState').textContent=phaseLabel();
 const num=assets.filter(a=>!missing(a.file)).length;
 $('introText').innerHTML=available()?('从全库选出 '+num+' 件近景成品。保留原有网格，<br class="wide">可直接下载，也可以先给车辆换个颜色。'):('浏览 '+num+' 件近景成品，查看作品细节和作者信息。');
 feature();
}
function params(opts={}){
 const args=new URLSearchParams();
 const items={collection:curGroup,category:curCategory,q,sort:order==='chosen'?'':order,page:curPage===1?'':curPage,asset:current,paint:$('paint')?.open?'1':'',...opts};
 for(const [k,v]of Object.entries(items))if(v)args.set(k,v);
 return (args.size?'?'+args:'');
}
function change(opts={},anchor='#library',push=false){
 const url=fixedBase.pathname+params(opts)+anchor;
 if(location.pathname+location.search+location.hash!==url)history[push?'pushState':'replaceState'](null,'',url);
}
function reset(group='',category=''){
 curGroup=group;curCategory=category;q='';order='chosen';curPage=1;
 $('query').value='';$('order').value='chosen';
}
function pressed(type,k,label,count,active){
 return '<button data-'+type+'="'+esc(k)+'" aria-pressed="'+(active===k)+'">'+esc(label)+' <span>'+count+'</span></button>';
}
function list(){
 const ok=a=>!missing(a.file);
 const rows=assets.filter(ok);
 $('groups').innerHTML=pressed('collection','','全部精选',rows.length,curGroup)+Object.entries(groups).map(([k,v])=>pressed('collection',k,v.label,v.numbers.filter(n=>ok(byId.get(n))).length,curGroup)).join('');
 const coll=groups[curGroup],pool=coll?coll.numbers.map(n=>byId.get(n)).filter(ok):rows;
 $('title').textContent=coll?.label||'全品类精选';
 $('collectionNote').textContent=notes[curGroup]||'';$('collectionNote').hidden=!curGroup;
 const options=Object.entries(categories).map(([k,v])=>[k,v,pool.filter(r=>r.category===k).length]).filter(t=>t[2]);
 if(!options.some(t=>t[0]===curCategory))curCategory='';
 $('categories').innerHTML=pressed('category','','全部',pool.length,curCategory)+options.map(([k,v,c])=>pressed('category',k,v,c,curCategory)).join('');
 const keywords=q.toLowerCase().trim().split(/\s+/);
 const data=pool.filter(a=>(!curCategory||a.category===curCategory)&&keywords.every(word=>[a.number,a.name,a.author,categories[a.category],a.format,a.description,coll?.topics?.[a.number]||''].join(' ').toLowerCase().includes(word)));
 if(order==='name')data.sort((a,b)=>a.number.localeCompare(b.number));
 else if(order==='faces')data.sort((a,b)=>(b.triangles||0)-(a.triangles||0)||a.number.localeCompare(b.number));
 else if(order==='size')data.sort((a,b)=>a.bytes-b.bytes);
 else if(!coll)data.sort((a,b)=>a.rank-b.rank);
 const count=data.length,pages=Math.ceil(count/limit);
 curPage=Math.min(Math.max(curPage,1),pages||1);
 $('total').textContent=count+' 件';
 $('reset').hidden=!q&&!curCategory&&order==='chosen';
 $('secondary').innerHTML=(curGroup&&extras.some(y=>y.group===curGroup&&!missing(y.key))?'<button data-extra="'+curGroup+'">查看本专题配套文件 ↓</button>':'')+(curCategory==='people'?'<button data-cast>上海女郎选角参考 ↗</button>':'');
 const begin=(curPage-1)*limit,end=Math.min(begin+limit,count);
 $('grid').innerHTML=count?data.slice(begin,end).map((a,i)=>{
  const n=a.number;
  return '<article class="card" data-number="'+n+'"><button class="picture '+(a.editor?'vehicle':a.shots===5?'portrait':a.category)+'" data-detail="'+n+'" aria-label="查看 '+esc(a.name)+' 的详情" style="--bg:'+a.background+'"><img loading="'+(i<4?'eager':'lazy')+'" decoding="async" src="'+cardImage(n)+'" alt="'+esc(a.name)+'" class="'+(a.format==='VDB'?'cloud':'')+'"><span class="code">'+n+'</span><span class="type">'+icon('go')+'</span></button><div class="cardBody"><button class="cardTitle" data-detail="'+n+'">'+esc(a.name)+'</button><div class="spec">'+formatCount(a)+'<span class="onlyWide"> · </span><span class="smallBreak">'+a.format+' · '+size(a.bytes)+'</span></div><div class="cardFoot">'+downloadTag(a.file,'下载 '+a.format,'cardGet','下载 '+n+' '+a.format)+(a.editor&&available(a.file)?paintTag(n):'<button class="see" data-detail="'+n+'">详情 '+icon('go')+'</button>')+'</div></div></article>';
 }).join(''):'<div class="nothing"><h3>当前范围没有匹配的模型</h3><p>可按完整编号、名称或作者查找。</p><button class="primary" data-clear>查看全部精选</button><a class="textBtn" href="../code-generated-world/#library">浏览全库 ↗</a></div>';
 $('grid').setAttribute('aria-busy','false');
 $('pages').innerHTML=pages>1?'<span>显示 '+(begin+1)+' – '+end+' 件，共 '+count+' 件</span><div class="pageNav" aria-label="分页"><button aria-label="上一页" data-page="'+(curPage-1)+'" '+(curPage<=1?'disabled':'')+'>'+icon('right','flip')+'</button>'+Array.from({length:pages},(_,i)=>'<button data-page="'+(i+1)+'" '+(curPage===i+1?'aria-current="page"':'')+'>'+(i+1)+'</button>').join('')+'<button aria-label="下一页" data-page="'+(curPage+1)+'" '+(curPage>=pages?'disabled':'')+'>'+icon('right')+'</button></div>':'';
}
function setPhoto(i){
 const a=byId.get(current);
 if(!a||!$('shot')||i<0||i>=a.shots)return;
 photo=i;$('shot').src=cardImage(a.number,i);
 $('shot').alt=a.name+' · '+(a.shots===5?'视角 '+(i+1):i===0?'全貌':'近景');
 document.querySelectorAll('[data-shot]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.shot===i)));
}
function header(title){return '<header class="bar">'+title+'<button data-close aria-label="关闭详情">'+icon('close')+'</button></header>'}
function show(n,update=true){
 if(!valid(n))return;
 current=n;
 const a=byId.get(n);
 detail.classList.toggle('small',!a||missing(a.file));
 if(!a||missing(a.file)){
  detail.innerHTML=header('<h2 id="detailName">'+n+'</h2>')+'<div class="unlisted"><h3>本期精选暂未提供这个编号</h3><p>可以在总库查看高精度模型，或浏览其他精选成品。</p><br><a href="'+preview(n)+'">前往全库 ↗</a></div>';
 }else{
  const visual='<div class="imageArea" style="--bg:'+a.background+'"><img id="shot" alt=""><div class="photoTools">'+(a.shots>1?Array.from({length:a.shots},(_,i)=>'<button data-shot="'+i+'" aria-label="切换到视角 '+(i+1)+'">'+(a.shots===5?pad(i+1):i===0?'全貌':'近景')+'</button>').join(''):'')+'</div></div>';
  const scans=a.category==='people',name=esc(a.name);
  const details='<div class="detailFacts"><div><small>'+(a.triangles?'三角面 · 含实例':'体积')+'</small><b>'+(a.triangles?number(a.triangles):'OpenVDB')+'</b></div><div><small>文件大小</small><b>'+size(a.bytes)+'</b></div><div><small>格式</small><b>'+a.format+'</b></div></div>';
  const code='<div class="meta"><div class="authorRow">'+esc(a.author)+' · <a href="'+cc+'#'+n.toLowerCase()+'" target="_blank" rel="noopener">'+esc(a.license)+' ↗</a></div><details><summary>处理记录与文件校验</summary><p>'+esc(a.change)+'</p><span>SHA-256</span><code>'+a.hash+'</code><button class="codeCopy" data-digest>复制校验值</button></details></div>';
  const buttons='<div class="actions">'+downloadTag(a.file,'下载 '+(a.editor?'原色 ':'')+a.format,'primary')+(a.editor?paintTag(n,'action'):'')+'</div>';
  detail.innerHTML=header('<div class="idline"><b>'+n+'</b><span>'+categories[a.category]+'</span></div>')+'<div class="viewgrid">'+visual+'<div class="rightPanel"><h2 id="detailName">'+name+'</h2><p>'+esc(a.description)+'</p>'+(scans?'<p class="note">'+esc(a.change)+'</p>':'')+details+buttons+(!ended()?'<a class="see" href="'+preview(n)+'" rel="noopener" target="_blank">'+icon('box')+'全屏高精度模型 '+icon('go')+'</a>':'')+'<p class="freeNote">'+(available(a.file)?'限时免费 · 免登录 · 截至 2027 年 12 月 30 日':phaseLabel())+'</p>'+(a.viewNote?'<p>'+esc(a.viewNote)+'</p>':'')+code+'</div></div>';
  setPhoto(0);
 }
 if(!detail.open)detail.showModal();
 detail.scrollTop=0;
 document.title=(a?.name||n)+' · 原面数精选';
 if(update)change({asset:n,paint:''},location.hash,true);
}
async function edit(n,update=true){
 const a=byId.get(n);
 if(!a?.editor||!available(a.file))return;
 const request=++editSeq;
 if(!detail.open)show(n,false);
 if(update)change({asset:n,paint:'1'},location.hash,true);
 try{
  editor=await import('./paint.js?v=hd6');
  if(request!==editSeq||!detail.open||current!==n||!available(a.file))return;
  editor.openPaint(n,()=>{
   if(request===editSeq&&current===n&&detail.open)change({asset:n,paint:''},location.hash);
  });
 }catch{
  if(request!==editSeq)return;
  change({asset:n,paint:''},location.hash);
  const el=detail.querySelector('.freeNote');
  if(el)el.textContent='编辑器未能载入，可重试或直接下载原色成品。';
 }
}
function sourceList(){
 const all=extras.filter(y=>!missing(y.key));
 $('fileCount').textContent=all.length+' 份';
 const cats=[...new Set(all.map(y=>y.cat))];
 $('fileFilters').innerHTML=pressed('filter','','全部',all.length,fileFilter)+cats.map(c=>pressed('filter',c,c,all.filter(x=>x.cat===c).length,fileFilter)).join('')+(groups[fileFilter]?pressed('filter',fileFilter,groups[fileFilter].label,all.filter(x=>x.group===fileFilter).length,fileFilter):'');
 const rows=all.filter(y=>!fileFilter||y.cat===fileFilter||y.group===fileFilter);
 $('fileTable').innerHTML=rows.map(y=>'<div class="filerow"><div><strong>'+esc(y.name)+'</strong><small>'+esc(y.author)+' · '+esc(y.license)+' · '+size(y.bytes)+'</small></div>'+downloadTag(y.key,'下载 '+(y.key.endsWith('.tif')?'TIFF':y.key.split('.').pop().toUpperCase()),'filelink','下载 '+y.name)+'</div>').join('');
}
function expandFiles(yes,group=''){
 fileFilter=group;sourceList();
 $('suppList').hidden=!yes;
 $('toggleFiles').setAttribute('aria-expanded',String(yes));$('toggleFiles').innerHTML=yes?'收起文件 ↑':'查看文件 '+icon('down');
}
function openList(k=''){expandFiles(true,k);change({},'#files');$('files').scrollIntoView({behavior:'instant'})}
function filter(k,category=''){
 reset(k,category);list();change({},'#library',true);browse();
}
function readLocation(first=false){
 ++editSeq;const p=new URLSearchParams(location.search),n=(p.get('asset')||'').toUpperCase();
 if(editor&&$('paint')?.open&&(!p.has('paint')||n!==current))editor.closePaint();
 curGroup=Object.hasOwn(groups,p.get('collection'))?p.get('collection'):'';
 curCategory=Object.hasOwn(categories,p.get('category'))?p.get('category'):'';
 curPage=Math.min(10,Math.max(1,parseInt(p.get('page'))||1));q=(p.get('q')||'').slice(0,80);
 order=['chosen','name','faces','size'].includes(p.get('sort'))?p.get('sort'):'chosen';
 $('query').value=q;$('order').value=order;
 if(!valid(n)){current='';if(detail.open)detail.close();document.title='原面数精选 · 代码生成世界'}
 list();
 if(location.hash==='#files'){expandFiles(true);if(first)$('files').scrollIntoView({behavior:'instant'})}
 if(location.hash==='#library'&&first)browse();
 if(valid(n)){
  show(n,false);if(p.get('paint')==='1'&&!$('paint')?.open)edit(n,false);
 }else if(location.hash==='#casting'){$('casting').showModal()}
}
function wire(){
 $('prev').onclick=()=>feature(-1);$('next').onclick=()=>feature(1);
 $('query').oninput=e=>{q=e.target.value;curPage=1;list();change()};
 $('order').onchange=e=>{order=e.target.value;curPage=1;list();change()};
 $('reset').onclick=()=>filter(curGroup);
 $('goFiles').onclick=e=>{e.preventDefault();openList()};
 $('toggleFiles').onclick=()=>expandFiles($('suppList').hidden);
 document.addEventListener('click',async e=>{
  const el=e.target.closest('button,a');if(!el||el.disabled)return;
  const d=el.dataset;
  if(d.file&&!available(d.file)){e.preventDefault();await sync(true);return}
  if('collection'in d){e.preventDefault();filter(d.collection)}
  if('category'in d){curCategory=d.category;curPage=1;list();change()}
  if('page'in d){curPage=+d.page;list();change();browse()}
  if('clear'in d)filter('');
  if(d.detail)show(d.detail);
  if(d.paint)edit(d.paint);
  if('shot'in d)setPhoto(+d.shot);
  if('close'in d)el.closest('dialog')?.close();
  if('info'in d)$('info').showModal();
  if('cast'in d){$('casting').showModal();change({},'#casting')}
  if('filter'in d){fileFilter=d.filter;sourceList()}
  if('extra'in d)openList(d.extra);
  if('digest'in d&&byId.has(current)){
   try{await navigator.clipboard.writeText(byId.get(current).hash);el.textContent='已复制'}catch{el.textContent='请选中上方校验值复制'}
  }
 });
 $('casting').addEventListener('close',()=>{if(location.hash==='#casting')change({},'#library')});
 detail.addEventListener('close',()=>{
  if(detail.open)return;detail.replaceChildren();if(!current)return;
  ++editSeq;current='';document.title='原面数精选 · 代码生成世界';change({asset:'',paint:''},location.hash);
 });
 document.addEventListener('keydown',e=>{
  if(!detail.open||$('paint')?.open||!byId.has(current))return;
  const count=byId.get(current).shots;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft')setPhoto((photo+(e.key==='ArrowRight'?1:-1)+count)%count);
 });
 for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{
  if(e.target===d){const box=d.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)d.close()}
 });
 window.addEventListener('popstate',()=>readLocation());
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 window.addEventListener('pageshow',e=>{if(e.persisted)sync(true)});
}
let busy=false,lastCheck=0;
async function sync(force=false){
 if(ended()&&assets.length&&!shown.startsWith('本期限免已结束')){front();list();sourceList();if(detail.open&&current)show(current,false);document.dispatchEvent(new Event('release-change'));shown='本期限免已结束/[]'}
 if(busy||(!force&&performance.now()-lastCheck<45000))return;
 busy=true;
 try{
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);
  try{
   const response=await fetch('./availability.json',{cache:'no-store',credentials:'omit',signal:c.signal,redirect:'error'});
   if(!response.ok)throw Error('missing');
   const data=await response.json();setSeason(response,data);flags=data;
  }finally{clearTimeout(timer)}
  $('notice').hidden=true;
 }catch{
  if(!flags||ended()){
   $('notice').textContent='暂时无法确认下载状态。请稍后刷新，仍可浏览图鉴。';$('notice').hidden=false;
  }
 }finally{
  lastCheck=performance.now();busy=false;
 }
 const mark=[phaseLabel(),JSON.stringify(flags?.withdrawn||[])].join('/');
 if(assets.length&&shown!==mark){
  shown=mark;
  front();list();sourceList();
  if(detail.open&&current)show(current,false);
  document.dispatchEvent(new Event('release-change'));
 }
}
async function main(){
 try{
  const [response]=await Promise.all([fetch('./catalog.json',{credentials:'omit'}),sync(true)]);
  if(!response.ok)throw Error('no catalog');
  const data=await response.json();
  if(data.items.length!==187||data.extras.length!==33||new Set(data.items.map(a=>a.number)).size!==187)throw Error('invalid catalog');
  for(const [i,a]of data.items.entries()){
   if(!valid(a.number)||a.file!==a.number+'.'+a.format.toLowerCase()||!['GLB','VDB'].includes(a.format)||!/^#[0-9a-f]{6}$/.test(a.background)||!Object.hasOwn(categories,a.category))throw Error('invalid file');
   a.rank=curated.includes(a.number)?curated.indexOf(a.number):curated.length+i;
  }
  if(data.extras.some(a=>!/^[a-z0-9_-]+\.(zip|hdr|tif)$/.test(a.key)))throw Error('invalid attachment');
  assets=data.items;groups=data.collections;extras=data.extras;byId=new Map(assets.map(a=>[a.number,a]));
  shown=[phaseLabel(),JSON.stringify(flags?.withdrawn||[])].join('/');
  wire();front();sourceList();readLocation(true);
  setInterval(()=>{if(!document.hidden&&((ended()&&!shown.startsWith('本期限免已结束'))||(!ended()&&performance.now()-lastCheck>180000)))sync(ended())},15000);
 }catch(e){
  $('grid').innerHTML='<div class="nothing"><h3>图鉴暂时无法载入</h3><p>请检查网络连接后重新加载。</p><a class="primary" href="'+esc(location.href)+'">重新加载</a></div>';
  $('grid').setAttribute('aria-busy','false');$('phase').textContent='等待载入';$('startPaint').hidden=true;
  console.error('图鉴载入失败',e.name);
 }
}
main();
