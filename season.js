// Copyright © 2026 Nankong
export const end=Date.parse('2027-12-29T00:00:00+08:00');
export const deadline='北京时间 2027 年 12 月 28 日结束';
export const files='https://github.com/dashizhihuan2018-source/world-detail-collection/releases/download/near-2026/';
let observed=0,at=0,open=false,excluded=new Set();
export function ended(){return Math.max(Date.now(),observed+performance.now()-at)>=end}
export function available(file){return open&&!ended()&&(!file||!excluded.has(file))}
export function missing(file){return excluded.has(file)}
export function setSeason(response,data){
 const server=Date.parse(response.headers.get('Date'));
 if(Number.isFinite(server)&&server>observed){observed=server;at=performance.now()}
 open=data?.ready===true&&data.count===187&&data.version==='near-2026'&&Date.parse(data.until)===end;
 excluded=new Set(Array.isArray(data?.withdrawn)?data.withdrawn:[]);
}
