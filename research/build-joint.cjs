'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),z=require('zlib');
const {state,checks,round,rms,hash,dot}=require('./build-multiday.cjs');
const K=require('../dist/kepler-fit'),survey=require('../dist/grail-tracking.json'),base=require('../dist/multiday.json');
const dir=process.argv[2],read=f=>fs.readFileSync(path.join(dir,f)),json=f=>JSON.parse(read(f));
const adaptive=process.argv[3]==='adaptive',segmented=adaptive||process.argv[3]==='segments',folder=adaptive?'research/adaptive-data/':segmented?'research/segment-data/':'research/joint-data/';
const meta=json(segmented?'segment-meta.json':'multi-meta.json'),events=meta.forces??json('joint-events.json'),links=meta.rates??json('joint-links.json');
const all=['a','b'].map(id=>json('od-'+id+'.json')),streams=all.map(s=>s.filter(r=>r.kind!=='fit'));
function solution(a,prefix){
 const file=prefix+'-'+a.id,aux=events[a.id],counts=aux.map(x=>8+3*x.impulses.length);
 const empty=aux.map(x=>({impulses:x.impulses,initial_kg:x.mass[0][1]}));
 if(!fs.existsSync(path.join(dir,file+'.txt')))return {sol:[null,null],forces:empty,link:[0,null,0,null,0,null],tests:[]};
 const [n,calls,loss,ca,ra,cb,rb,ct,rt,ch,rh,cr,rr,...values]=read(file+'.txt').toString().trim().split(/\s+/).map(Number);
 assert.equal(n,counts[0]+counts[1]);assert.equal(values.length,n+n*n);assert(values.every(Number.isFinite));
 const cov=values.slice(n),bin=read(file+'.bin'),v=new Float64Array(bin.buffer,bin.byteOffset,bin.byteLength/8);
 assert.equal(v.length,(12+n)*(a.minutes+1));assert(v.every(Number.isFinite));
 const forces=[],sol=counts.map((size,id)=>{
  const offset=id?counts[0]:0,p=values.slice(offset,offset+size);
  const impulses=empty[id].impulses.map((e,k)=>({...e,dv:p.slice(8+3*k,11+3*k).map(x=>round(e.prior*x))}));
  forces.push({...empty[id],impulses,srp:round(1+.3*p[6]),thermal:round(1+p[7])});
  const rows=new Float64Array((a.minutes+1)*12),partials=[];
  for(let i=0;i<=a.minutes;i++){
   const k=i*(12+n)+offset+6*id;
   rows.set(v.subarray(k,k+6),12*i);partials.push(v.subarray(k+6,k+6+size));
  }
  return {start:a.start,minutes:a.minutes,rows,partials,count:id?cb:ca,train:round(id?rb:ra)};
 });
 const tests=[];
 for(const [j,rate,change] of links[a.id]){
  const minute=(j+(a.lo??0))%60;
  if(minute<45)continue;
  const r=i=>[0,1,2].map(k=>sol[1].rows[12*j+i+k]-sol[0].rows[12*j+i+k]);
  const d=r(0),range=Math.hypot(...d),err=1000*dot(d,r(3))/range-rate;
  const delta=j>0&&minute>45&&change<1e19?1000*(range-Math.hypot(...r(-12)))-change:null;
  tests.push([a.start+60*j,err,delta]);
 }
 const check=statistics(tests);
 assert(check[0]===ch&&check[2]===cr&&Math.abs(check[1]-rh)<1e-5&&Math.abs(check[3]-rr)<1e-4);
 return {sol,forces,tests,cov,link:[ct,round(rt),...check],calls,loss:round(loss)};
}
// Adjacent held-out residuals are diagnostics only, never fit weights.
function lag(rows){
 const x=[],y=[];
 for(let i=1;i<rows.length;i++){
  const [t,r,id]=rows[i],[u,q,prev]=rows[i-1];
  if(id!==prev||Math.abs(t-u-60)>1)continue;
  x.push(q);y.push(r);
 }
 if(x.length<10)return [x.length,null];
 const center=v=>{const m=v.reduce((s,a)=>s+a,0)/v.length;return v.map(x=>x-m);};
 const a=center(x),b=center(y);
 return [x.length,round(dot(a,b)/Math.sqrt(dot(a,a)*dot(b,b)))];
}
function held(s,obs){
 return s?obs.filter(o=>o.kind==='hold').map(o=>{
  const q=state(s,o.t),x=o.g.slice(0,3).map((g,i)=>g-q[i]),v=o.g.slice(3).map((g,i)=>q[3+i]-g);
  return [o.t,1000*dot(x,v)/Math.hypot(...x)-o.y,o.id];
 }):[];
}
function statistics(tests){
 const delta=tests.map(t=>t[2]).filter(Number.isFinite);
 return [tests.length,round(rms(tests.map(t=>t[1]))),delta.length,round(rms(delta))];
}
function uncertainty({sol,cov},start,n){
 if(!cov)return null;
 const t=Array.from({length:n},(_,i)=>(i-(n-1)/2)*60),integrate=v=>{
  let sum=0;
  return K.quadratic(v.map((x,i)=>i?(sum+=(x+v[i-1])*30):0),t);
 };
 const kinetic=Array(n).fill(0),jac=[];
 for(const [id,s] of sol.entries()){
  const sign=id?1:-1,raw=t.map((_,i)=>state(s,start+60*i));
  for(const [i,v] of raw.entries())kinetic[i]+=sign*(v[3]**2+v[4]**2+v[5]**2)/2;
  const u=(start-s.start)/60,at=t.map((_,k)=>{
   const x=u+k,i=Math.min(Math.max(0,Math.floor(x)-3),s.minutes-7);
   const v=new Float64Array(s.partials[0].length);
   for(let j=0;j<8;j++){
    let w=sign;
    for(let l=0;l<8;l++)if(l!==j)w*=(x-i-l)/(j-l);
    for(let l=0;l<v.length;l++)v[l]+=w*s.partials[i+j][l];
   }
   return v;
  });
  for(let j=0;j<s.partials[0].length;j++)jac.push(integrate(at.map(q=>q[j])));
 }
 const wave=integrate(kinetic),power=dot(wave,wave);
 let variance=0;
 for(let i=0;i<jac.length;i++)for(let j=0;j<jac.length;j++)variance+=cov[i*jac.length+j]*dot(jac[i],jac[j]);
 return power>1e-18&&variance>=0?round(Math.sqrt(variance/power)):null;
}
const models={},files=[],refs=adaptive?require('../dist/segmented.json').files.filter(f=>f.name.startsWith('serial-')):[];
fs.mkdirSync(folder,{recursive:true});
for(const mode of (adaptive?['adaptive']:segmented?['serial','white']:['joint'])){
for(const [field,original] of [['glgm3','jl'],['grgm1200a','jg']]){
 const prefix=adaptive?'a'+original[1]:segmented?'rs'+original[1]+(mode==='white'?'w':'c'):original;
 const arcs=[],rows=[],degree=base.models[field].degree;
 for(const phase of [0,1]){
  const parts=[];let offset=0;
  for(const a of meta.arcs.filter(r=>Number((r.parent??r.id)>=30)===phase)){
   const result=solution(a,prefix),{sol,forces,tests,link,calls,loss}=result;
   const record={id:a.id,start:a.start,minutes:a.minutes,first:a.days[0],last:a.days.at(-1),block:files.length,offset,forces,link,calls,loss};
   if(segmented){
    const parent=require('../dist/joint-orbits.json').models[field].arcs[a.parent];
    const removed=sol[0]?read(('rs'+original[1])+'-edit-'+a.id+'.txt').toString().trim().split(/\s+/).map(Number):[null,null];
    Object.assign(record,{parent:a.parent,reason:a.reason,priorPair:!!(parent.a&&parent.b),removed:removed.slice(0,2),restart:removed[2]===1});
   }
   const gaps=adaptive?require('./gap-diagnostics.cjs')(dir,prefix,a,record,tests,all):null;
   if(adaptive)record.removed=all.map((s,i)=>s.filter(r=>r.kind==='fit'&&r.t>=a.start&&r.t<a.start+60*a.minutes).length-sol[i].count);
   const obs=streams.map(s=>s.filter(r=>r.t>=a.start&&r.t<a.start+60*a.minutes));
   if(segmented)record.lags=[...obs.map((v,i)=>lag(held(sol[i],v))),lag(tests.map(([t,r])=>[t,r,0]))];
   const block=Buffer.alloc((a.minutes+1)*48);
   for(const [i,s] of sol.entries()){
    record[i?'b':'a']=s?{count:s.count,train:s.train,test:checks(s,obs[i])}:null;
    if(s)for(let j=0;j<=a.minutes;j++)for(let k=0;k<6;k++)block.writeFloatLE(s.rows[j*12+k],48*j+24*i+4*k);
   }
   offset+=block.length;parts.push(block);arcs.push(record);
   for(const index of a.indices){
    const [key,n]=survey.rows[index],start=+key.split('/')[1],end=start+(n-1)*60;
    if(a.cross?.includes(index)){
     const blank=[0,0,null,null];
     rows.push([key,a.id,blank,blank,null,blank,true]);continue;
    }
    const stats=obs.map((s,i)=>checks(sol[i],s.filter(r=>r.t>=start&&r.t<=end)));
    rows.push([key,a.id,...stats,uncertainty(result,start,n),statistics(tests.filter(([t])=>t>=start&&t<=end)),...(adaptive?[false,gaps(start,n)]:[])]);
   }
  }
  const raw=Buffer.concat(parts);
  let reference;
  if(mode==='white'||adaptive){
   const ref=(adaptive?refs:files).find(f=>f.name==='serial-'+field+'-'+phase+'.gz');
   reference=ref.id;
   const v=z.gunzipSync(fs.readFileSync('research/segment-data/'+ref.name));
   assert.equal(raw.length,v.length);
   for(let i=0;i<v.length;i++)raw[i]^=v[i];
  }
  const bytes=z.gzipSync(raw,{level:9}),name=(segmented?mode+'-':'')+field+'-'+phase+'.gz';
  fs.writeFileSync(folder+name,bytes);
  files.push({name,id:hash(bytes),size:bytes.length,raw:raw.length,reference});
 }
 if(segmented)(models[mode]??={})[field]={degree,arcs,rows};
 else models[field]={degree,arcs,rows};
 console.log(field,arcs.filter(x=>x.a).length,rows.filter(x=>x[4]!=null).length);
}
}
const sources=hash(JSON.stringify(require('./joint-sources.json'))),training=[...base.training,hash(read('joint.in'))];
if(segmented)training.push(hash(read('segments.in')));
if(adaptive)training.push(hash(JSON.stringify(require('../dist/segmented.json'))));
const data={...base,sources,training,files,models},text=JSON.stringify(data);
if(segmented){
 const bytes=z.gzipSync(text,{level:9}),name='solutions.gz';
 fs.writeFileSync(folder+name,bytes);
 const bundle={id:hash(bytes),size:bytes.length,raw:Buffer.byteLength(text),name};
 const manifest=JSON.stringify({index:data.index,files:[bundle,...files],...(adaptive?{refs}:{})});
 fs.writeFileSync(adaptive?'dist/adaptive.json':'dist/segmented.json',manifest+'\n');
 console.log('manifest',hash(manifest));
}else fs.writeFileSync('dist/joint-orbits.json',text+'\n');
console.log(hash(text),z.gzipSync(text).length);
