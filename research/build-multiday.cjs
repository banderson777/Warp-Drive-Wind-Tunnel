'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),z=require('node:zlib');
const K=require('../dist/kepler-fit'),survey=require('../dist/grail-tracking.json');
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),rms=v=>v.length?Math.sqrt(dot(v,v)/v.length):null;
const round=v=>Number.isFinite(v)?+v.toPrecision(7):null;
function state(sol,time){
 const u=(time-sol.start)/60,i=Math.min(Math.max(0,Math.floor(u)-3),sol.minutes-7);
 assert(u>=0&&u<=sol.minutes);
 if(Number.isInteger(u))return sol.rows.subarray(12*u,12*u+12);
 const v=new Float64Array(12);
 for(let j=0;j<8;j++){
  let w=1;
  for(let k=0;k<8;k++)if(k!==j)w*=(u-i-k)/(j-k);
  for(let k=0;k<12;k++)v[k]+=w*sol.rows[(i+j)*12+k];
 }
 return v;
}
function checks(sol,obs){
 if(!sol)return [0,0,null,null];
 const error=r=>{
  const v=state(sol,r.t),g=r.g,x=g[0]-v[0],y=g[1]-v[1],w=g[2]-v[2];
  return 1000*((v[3]-g[3])*x+(v[4]-g[4])*y+(v[5]-g[5])*w)/Math.hypot(x,y,w)-r.y;
 };
 const s=obs.filter(r=>r.kind==='hold').map(error),x=obs.filter(r=>r.kind==='x'),res=[];
 for(let i=0,j;i<x.length;i=j){
  j=i+1;
  while(j<x.length&&x[j].id===x[i].id&&x[j].t-x[j-1].t<61)j++;
  if(j-i<10)continue;
  const block=x.slice(i,j),v=block.map(error),t=block.map(r=>r.t-block[0].t);
  const tm=t.reduce((s,y)=>s+y)/t.length,vm=v.reduce((s,y)=>s+y)/v.length,h=t.map(a=>a-tm);
  const slope=dot(h,v)/dot(h,h);
  res.push(...v.map((y,k)=>y-vm-slope*h[k]));
 }
 return [s.length,res.length,round(rms(s)),round(rms(res))];
}
function uncertainty(sol,start,n){
 if(!sol.every(Boolean))return null;
 const t=Array.from({length:n},(_,i)=>(i-(n-1)/2)*60);
 const differential=Array(n).fill(0);
 let variance=0;
 for(const [id,s] of sol.entries()){
  const raw=t.map((_,i)=>state(s,start+60*i));
  const integrate=v=>{
   let sum=0;
   return K.quadratic(v.map((x,i)=>i?(sum+=(x+v[i-1])*30):0),t);
  };
  const kinetic=integrate(raw.map(v=>(v[3]**2+v[4]**2+v[5]**2)/2));
  for(let i=0;i<n;i++)differential[i]+=(id?1:-1)*kinetic[i];
  const jac=Array.from({length:6},(_,j)=>integrate(raw.map(v=>v[j+6])));
  for(let i=0;i<6;i++)for(let j=0;j<6;j++)variance+=s.cov[i*6+j]*dot(jac[i],jac[j]);
 }
 const power=dot(differential,differential);
 return power>1e-18&&variance>=0?round(Math.sqrt(variance/power)):null;
}
function readSolution(arc,base,dir,runs){
 const candidates=[];
 for(const n of runs){
  const name=path.join(dir,base[0]+n+'-'+arc.id+base[1]);
  if(!fs.existsSync(name+'.txt'))continue;
  const [count,loss,iters,seed,rms,...cov]=fs.readFileSync(name+'.txt','utf8').trim().split(/\s+/).map(Number);
  assert(cov.length===36&&cov.every(Number.isFinite)&&count>=60&&rms<=30);
  candidates.push({count,loss,iters,seed,rms,cov,name,n});
 }
 const sol=candidates.sort((a,b)=>a.loss-b.loss)[0];
 if(!sol)return null;
 const bin=fs.readFileSync(sol.name+'.bin');
 assert.equal(bin.length,(arc.minutes+1)*96);
 const rows=new Float64Array(bin.buffer,bin.byteOffset,bin.byteLength/8);
 assert(rows.every(Number.isFinite));
 return {...sol,rows,start:arc.start,minutes:arc.minutes};
}
function build(dir,runs){
 const read=file=>fs.readFileSync(path.join(dir,file));
 const meta=JSON.parse(read('multi-meta-0.json'));
 assert.equal(meta.index,survey.index);
 const streams=['a','b'].map(id=>JSON.parse(read('od-'+id+'.json')).filter(r=>r.kind!=='fit'));
 const models={},files=[];
 for(const [field,prefix,degree] of [['glgm3','l',150],['grgm1200a','g',180]]){
  const arcs=[],rows=[],offsets=[0,0],full=[0,0];
  for(const phase of [0,1]){
   const pieces=[];
   let offset=0;
   for(const a of meta.arcs.filter(r=>Number(r.id>=30)===phase)){
    const sol=['a','b'].map(id=>readSolution(a,[prefix,id],dir,runs));
    const record={id:a.id,start:a.start,minutes:a.minutes,first:a.days[0],last:a.days.at(-1),block:files.length,offset};
    for(const [id,s] of sol.entries()){
     const tag=id?'b':'a';
     const stream=streams[id];
     while(full[id]<stream.length&&stream[full[id]].t<a.start)full[id]++;
     const first=full[id];
     while(full[id]<stream.length&&stream[full[id]].t<a.start+60*a.minutes)full[id]++;
     const test=checks(s,stream.slice(first,full[id]));
     record[tag]=s?{count:s.count,train:round(s.rms),huber:round(s.loss),iteration:s.iters,seed:s.seed,run:s.n,test}:null;
    }
    const vector=Buffer.alloc((a.minutes+1)*48);
    for(let k=0;k<=a.minutes;k++)for(let id=0;id<2;id++)if(sol[id]){
     for(let j=0;j<6;j++)vector.writeFloatLE(sol[id].rows[k*12+j],k*48+24*id+4*j);
    }
    offset+=vector.length;pieces.push(vector);
    arcs.push(record);
    for(const index of a.indices){
     const [key,n]=survey.rows[index],start=+key.split('/')[1],end=start+(n-1)*60;
     const stats=streams.map((stream,id)=>{
      while(offsets[id]<stream.length&&stream[offsets[id]].t<start)offsets[id]++;
      let j=offsets[id];
      while(j<stream.length&&stream[j].t<=end)j++;
      return checks(sol[id],stream.slice(offsets[id],j));
     });
     rows.push([key,a.id,...stats,uncertainty(sol,start,n)]);
    }
   }
   const raw=Buffer.concat(pieces),bytes=z.gzipSync(raw,{level:9}),name=field+'-'+phase+'.gz';
   fs.mkdirSync('research/multiday-data',{recursive:true});
   fs.writeFileSync('research/multiday-data/'+name,bytes);
   files.push({id:hash(bytes),size:bytes.length,raw:raw.length,name});
  }
  assert.equal(rows.length,survey.rows.length);
  models[field]={degree,arcs,rows};
  const count=test=>rows.filter(test).length;
  console.log(field,'arc pairs',arcs.filter(a=>a.a&&a.b).length,'window pairs',count(r=>r[4]!=null),'eligible',count(r=>r[4]!=null&&r[4]<=.05&&r.slice(2,4).every(x=>Math.min(x[0],x[1])>=10&&Math.max(x[2],x[3])<=.5)));
 }
 const data={index:meta.index,sources:require('../dist/grail-orbits.json').sources,lp:meta.lp,lpHash:meta.lpHash,grgmHash:meta.grgmHash,
  plane:meta.plane,training:runs.map(i=>JSON.parse(read('multi-meta-'+[0,-12,12][i-4]+'.json')).trainingHash),files,models};
 const text=JSON.stringify(data);
 fs.writeFileSync('dist/multiday.json',text+'\n');
 console.log(hash(text),files.map(f=>f.size));
}
module.exports={state,checks,uncertainty,round,rms,hash,dot};
if(require.main===module)build(process.argv[2],[4,5,6]);
