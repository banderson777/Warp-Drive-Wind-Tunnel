'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const K=require('../dist/kepler-fit'),{state,round,rms}=require('./build-multiday.cjs');
const norm=v=>Math.hypot(...v);
function segment(dir,prefix,a,record,tests,streams){
 const read=name=>fs.readFileSync(path.join(dir,name));
 const nums=name=>read(name).toString().trim().split(/\s+/).map(Number);
 const [steps,...params]=nums(prefix+'-'+a.id+'.noise');
 assert(params.length===9&&steps>0);
 record.updates=steps;
 record.weights=[0,3,6].map(k=>params.slice(k,k+3).map(round));
 const folds=['a','b'].map(k=>{
  const f=prefix+k+'-'+a.id;
  if(!fs.existsSync(path.join(dir,f+'.txt')))return null;
  const b=read(f+'.bin'),v=new Float64Array(b.buffer,b.byteOffset,b.byteLength/8);
  assert(v.length===12*(a.minutes+1)&&v.every(Number.isFinite));
  const t=nums(f+'.txt');
  return {rows:v,start:a.start,minutes:a.minutes,counts:[t[3],t[5],t[7]]};
 });
 record.folds=folds.map(f=>f?.counts??null);
 const occupied=new Uint8Array(a.minutes+1);
 for(const stream of streams)for(const o of stream){
  const t=(o.t-a.start)/60;
  if(t< -1||t>a.minutes+1)continue;
  for(let i=Math.max(0,Math.ceil(t-1));i<=Math.min(a.minutes,t+1);i++)occupied[i]=1;
 }
 const gaps=[];
 for(let i=0;i<occupied.length;){
  if(occupied[i]){i++;continue;}
  let j=i+1;
  while(j<occupied.length&&!occupied[j])j++;
  if(j-i>=10)gaps.push([a.start+60*i,a.start+60*(j-1)]);
  i=j;
 }
 const kinetic=v=>[3,9].reduce((s,k)=>s+(k===3?-1:1)*(v[k]**2+v[k+1]**2+v[k+2]**2)/2,0);
 function window(start,n){
  const end=start+(n-1)*60,spans=gaps.map(([x,y])=>[Math.max(x,start),Math.min(y,end)]).filter(([x,y])=>y-x>=540);
  const inGap=t=>spans.some(([x,y])=>t>=x&&t<=y);
  const held=tests.filter(([t])=>inGap(t)),rate=held.map(t=>t[1]);
  const range=held.filter(([t,r,z])=>z!==null&&inGap(t-60)).map(t=>t[2]);
  const result={spans,ka:rate.length,rate:round(rms(rate)),changes:range.length,range:round(rms(range)),
   va:null,vb:null,phase:null,phase_ps:null,speed:null};
  if(!folds.every(Boolean))return result;
  const va=[],vb=[],speed=[],diff=[],base=[],time=[];
  for(let i=0;i<n;i++){
   const t=start+i*60,[x,y]=folds.map(f=>state(f,t));
   time.push(i*60);
   diff.push(kinetic(x)-kinetic(y));base.push((kinetic(x)+kinetic(y))/2);
   for(const k of [3,9]){
    const u=x.slice(k,k+3),v=y.slice(k,k+3);
    speed.push(1000*(norm(u)-norm(v)));
    if(inGap(t))(k===3?va:vb).push(1000*norm(u.map((z,l)=>z-v[l])));
   }
  }
  const phase=v=>{
   let s=0;
   return rms(K.quadratic(v.map((x,i)=>i?(s+=30*(x+v[i-1])):0),time));
  };
  const error=phase(diff),signal=phase(base);
  Object.assign(result,{va:round(rms(va)),vb:round(rms(vb)),speed:round(rms(speed)),
   phase:signal>1e-12?round(error/signal):null,phase_ps:round(error*1e18/299792458**2)});
  return result;
 }
 return window;
}
module.exports=segment;
