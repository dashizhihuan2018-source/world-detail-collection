// Copyright © 2026 Nankong. 保留所有权利
import {available} from './season.js?v=hd6';
const sha256=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const abort=()=>{throw new DOMException('已退出车漆编辑','AbortError')};
export async function loadVehicle(n,progress,signal){
 if(!available(n+'.glb'))throw Error('本期下载尚未开放或已经结束。');
 if(!crypto.subtle)throw Error('请通过 HTTPS 打开本站。');
 const response=await fetch(new URL('profiles.json',import.meta.url),{signal,credentials:'omit'});
 if(!response.ok)throw Error('无法读取车辆档案，请稍后重试。');
 const profiles=await response.json(),info=profiles[n];
 if(!info||info.number!==n||!/^CL\d{4}$/.test(n)||info.bytes>110000000)throw Error('本期未收录该车辆。');
 const output=new Uint8Array(info.bytes);
 let stored=0,loaded=0,cursor=0,lastPercent=-1;
 const announce=()=>{
  const percent=Math.min(99,Math.floor(loaded*100/info.bytes));
  if(lastPercent!==percent){lastPercent=percent;progress(info,percent)}
 };
 const parts=info.parts.map((part,i)=>{
  const offset=stored;stored+=part.bytes;
  if(part.path!==('paint-data/'+n+'/'+String(i).padStart(2,'0')+'.bin')||part.bytes>10485760||part.bytes<1)throw Error('车辆档案与文件不符。');
  return {...part,offset};
 });
 if(stored!==info.bytes)throw Error('车辆长度不匹配。');
 announce();
 // Each range is checked against the server's exact interval. Keep received
 // bytes on a network interruption. A server without Range may send the full part.
 const width=524288,jobs=[];
 async function range(part,first,last,allowWhole){
  let pos=first;
  for(let t=0;t<6;t++){
   if(signal.aborted)abort();
   if(!available(n+'.glb'))throw Error('本期下载已关闭。');
   const stop=new AbortController(),cancel=()=>stop.abort();signal.addEventListener('abort',cancel,{once:true});
   let timer;
   const reset=()=>{clearTimeout(timer);timer=setTimeout(cancel,28000)};
   try{
    reset();
    const r=await fetch(new URL(part.path,import.meta.url),{signal:stop.signal,headers:{Range:'bytes='+pos+'-'+(last-1)},cache:'no-store',credentials:'omit',redirect:'error'});
    let end=last;
    if(r.status===206){
     if(r.headers.get('Content-Range')!=='bytes '+pos+'-'+(last-1)+'/'+part.bytes||!['identity',null].includes(r.headers.get('Content-Encoding')))throw Error('文件范围错误。');
    }else if(r.status===200&&allowWhole){
     loaded-=pos;pos=0;end=part.bytes;
    }else throw Error('服务器未能读取文件分段。');
    function append(value){
     if(pos+value.length>end)throw Error('文件长度不符。');
     output.set(value,part.offset+pos);pos+=value.length;loaded+=value.length;reset();announce();
    }
    if(r.body?.getReader){
     const reader=r.body.getReader();
     for(;;){const {value,done}=await reader.read();if(done)break;append(value)}
    }else append(new Uint8Array(await r.arrayBuffer()));
    if(pos!==end)throw Error('下载不完整。');
    return end;
   }catch(e){
    stop.abort();
    if(signal.aborted)abort();
    if(t===5)throw Error('网络中断，请重试。');
    if(pos>=last){loaded-=pos-first;pos=first}
    await pause(360*(t+1));
   }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel)}
  }
 }
 // Start with one request on each part. Add remaining ranges only after a valid 206.
 for(const part of parts)jobs.push([part,0,Math.min(part.bytes,width),true]);
 async function task(){
  while(cursor<jobs.length){
   const [part,first,last,probe]=jobs[cursor++];
   const end=await range(part,first,last,probe);
   if(probe)for(let a=end;a<part.bytes;a+=width)jobs.push([part,a,Math.min(part.bytes,a+width),false]);
  }
 }
 // A single-part vehicle also needs parallel workers once range support is known.
 const [file,start,until]=jobs[cursor++];
 const firstEnd=await range(file,start,until,true);
 for(let a=firstEnd;a<file.bytes;a+=width)jobs.push([file,a,Math.min(file.bytes,a+width),false]);
 const batch=async()=>{await Promise.all(Array.from({length:Math.min(5,jobs.length-cursor)},()=>task()))};
 while(cursor<jobs.length)await batch();
 for(const p of parts){
  if(await sha256(output.subarray(p.offset,p.offset+p.bytes))!==p.sha)throw Error('车身数据校验不符，已停止编辑。');
 }
 if(signal.aborted)abort();
 if(await sha256(output)!==info.sha)throw Error('成品与档案不符，已停止编辑。');
 if(!available(n+'.glb'))throw Error('该文件暂未开放。');
 const buf=output.buffer,h=new DataView(buf),length=h.getUint32(12,true),binOffset=28+length;
 if(h.getUint32(0,true)!==0x46546c67||h.getUint32(4,true)!==2||h.getUint32(8,true)!==buf.byteLength||h.getUint32(16,true)!==0x4e4f534a||h.getUint32(24+length,true)!==0x004e4942)throw Error('模型容器不完整。');
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,length)));
 if(doc.buffers.length!==1||binOffset+doc.buffers[0].byteLength>buf.byteLength||doc.buffers.some(b=>b.uri)||doc.images?.some(b=>b.uri))throw Error('模型有未嵌入的依赖。');
 progress(info,100);
 return {info,buf,doc,binOffset};
}
const swatches={'CL0037-2':[169,116,7],'CL0051-3':[0,18,242],'CL0098-7':[218,37,29],'CL0098-19':[227,5,32]};
const atlases={'CL0057-0':['red',28,66,92],'CL0097-0':['yellow',22,64,151]};
const rgb=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16));
const linear=x=>x<=10?x/255/12.92:Math.pow((x/255+.055)/1.055,2.4);
const clamp=x=>Math.min(1,Math.max(0,x));
const luma=(r,g,b)=>.2126*r+.7152*g+.0722*b;
export async function recolor(s,i,d,signal){
 const mat=s.doc.materials[i].pbrMetallicRoughness;
 const tex=s.doc.textures[mat.baseColorTexture.index],image=s.doc.images[tex.source],view=s.doc.bufferViews[image.bufferView];
 const bytes=new Uint8Array(s.buf,s.binOffset+(view.byteOffset||0),view.byteLength);
 const original=new Blob([bytes],{type:image.mimeType});
 const source=new Image(),url=URL.createObjectURL(original);
 try{source.src=url;await source.decode()}finally{URL.revokeObjectURL(url)}
 if(signal.aborted)abort();
 const w=source.naturalWidth,h=source.naturalHeight,canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx)throw Error('当前设备无法读取贴图。');
 ctx.drawImage(source,0,0);
 const key=s.n+'-'+i,target=rgb(d.color),sample=d.sample||swatches[key],atlas=atlases[key],tol=d.tolerance;
 const ref=sample?luma(...sample)+18:1;
 let hits=0;
 try{
  for(let y=0;y<h;y+=256){
   if(signal.aborted)abort();
   const strip=ctx.getImageData(0,y,w,Math.min(h-y,256)),data=strip.data;
   for(let j=0;j<data.length;j+=4){
    const r=data[j],g=data[j+1],b=data[j+2],lum=luma(r,g,b);
    let weight,brightness;
    if(sample){
     const dist=Math.max(Math.abs(r-sample[0]),Math.abs(g-sample[1]),Math.abs(b-sample[2]));
     weight=clamp((tol+2-dist)/Math.max(3,tol*.21));brightness=(lum+18)/ref;
    }else if(atlas){
     const strength=atlas[0]==='red'?r-Math.max(g,b):Math.min(g,r)-b;
     weight=clamp((strength-atlas[1])/(atlas[2]-atlas[1]));
     brightness=Math.min(1.38,Math.max(.08,(lum+8)/(atlas[3]+8)));
    }else{weight=clamp((lum-35)/80);brightness=.46+.54*(lum/255)}
    if(weight>0&&data[j+3])hits++;
    if(weight>0)for(let k=0;k<3;k++)data[j+k]=Math.round(data[j+k]*(1-weight)+target[k]*brightness*weight);
   }
   ctx.putImageData(strip,0,y);await pause(0);
  }
  if(!hits)throw Error('请选择有颜色的车身位置。');
  if(signal.aborted)abort();
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('贴图导出失败。')),'image/png'));
  if(signal.aborted)abort();return blob;
 }finally{canvas.width=1;canvas.height=1}
}
export function paintedFile(s,d){
 if(!available(s.n+'.glb'))throw Error('下载已关闭。');
 if(!/^#[0-9a-f]{6}$/i.test(d.color)||!d.ids.length||s.info.sha!==d.sha)throw Error('请选择有效的涂装。');
 const g=structuredClone(s.doc),originalLength=g.buffers[0].byteLength;
 const body=[new Uint8Array(s.buf,s.binOffset,originalLength)];let used=originalLength;
 const pad=()=>{const bytes=(4-used%4)%4;if(bytes){body.push(new Uint8Array(bytes));used+=bytes}};
 for(const i of d.ids){
  if(!s.info.options.some(o=>o.index===i))throw Error('无法匹配材质。');
  const m=g.materials[i],p=m.pbrMetallicRoughness??={},alpha=p.baseColorFactor?.[3]??1;
  if(s.n==='CL0052'&&i===48&&d.ids.length===2)delete p.baseColorTexture;
  if(p.baseColorTexture){
   const png=s.tinted.get(i);if(!png)throw Error('贴图尚未更新，请稍后重试。');
   pad();const offset=used;body.push(png);used+=png.size;
   const bufferView=g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:png.size})-1;
   const source=g.images.push({bufferView,mimeType:'image/png'})-1;
   const old=g.textures[p.baseColorTexture.index];
   p.baseColorTexture.index=g.textures.push({...old,source})-1;
   p.baseColorFactor=[1,1,1,alpha];
  }else{p.baseColorFactor=[...rgb(d.color).map(linear),alpha]}
 }
 g.buffers[0].byteLength=used;pad();
 if(!g.asset.extras||typeof g.asset.extras!=='object'||Array.isArray(g.asset.extras))g.asset.extras={sourceExtras:g.asset.extras};
 const info=s.info;
 g.asset.extras.NankongPaint={number:s.n,title:info.name,source:info.source,author:info.author,license:info.license,licenseUrl:info.licenseUrl,sourceSha256:info.sha,change:'Paint adjusted with the Nankong vehicle editor',color:d.color,materials:d.ids};
 const json=new TextEncoder().encode(JSON.stringify(g)),spaces=new Uint8Array((4-json.length%4)%4).fill(32);
 const span=json.length+spaces.length,total=28+span+used;
 const begin=new DataView(new ArrayBuffer(20)),bin=new DataView(new ArrayBuffer(8));
 [0x46546c67,2,total,span,0x4e4f534a].forEach((n,i)=>begin.setUint32(i*4,n,true));
 bin.setUint32(0,used,true);bin.setUint32(4,0x004e4942,true);
 const blob=new Blob([begin.buffer,json,spaces,bin.buffer,...body],{type:'model/gltf-binary'});
 if(blob.size!==total)throw Error('文件长度异常，已停止下载。');
 return blob;
}
