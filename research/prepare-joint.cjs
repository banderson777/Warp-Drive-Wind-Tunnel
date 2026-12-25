'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const A=require('../dist/astronomy.browser.min'),F=require('../dist/flight-lab'),base=require('../dist/multiday.json');
const dir=process.argv[2],read=n=>fs.readFileSync(path.join(dir,n)),write=(n,b)=>fs.writeFileSync(path.join(dir,n),b);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const meta=JSON.parse(read('multi-meta.json')),sources=[],lines=[],events=[],links=[];
const root='https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/';
assert.equal(hash(read('multi.in')),base.training[2]);
async function product(day,type,id){
 const d=day.replaceAll('-','_'),name=type+'_'+d+'_'+id+'_04.asc';
 const url=root+'level_1b'+'/'+d+'/'+name;
 if(!fs.existsSync(path.join(dir,name))){
  const r=await fetch(url);assert(r.ok,url);write(name,Buffer.from(await r.arrayBuffer()));
 }
 const b=read(name);sources.push({url,sha256:hash(b)});
 if(type==='kbr1c')return F.parse(name,b).rows;
 const [h,s]=b.toString().split('END OF HEADER'),rows=s.trim()?s.trim().split(/\r?\n/).map(l=>l.trim().split(/\s+/)):[];
 assert(h.includes('NASA')&&h.includes('JPL')&&h.toLowerCase().replaceAll('-','_').includes(name));
 assert.equal(+h.match(/NUMBER OF DATA RECORDS\s*:\s*(\d+)/)[1],rows.length);
 for(const v of rows)assert(v.length===(type==='mas1b'?7:29)&&v[2]==='T'&&v[3]===id.toUpperCase());
 return rows;
}
const epoch=v=>+v[0]+v[1]/1e6;
async function prepare(){
 for(const a of meta.arcs){
  const {start,minutes,id}=a;
  lines.push(id);
  for(let j=0;j<=minutes;j+=5){
   const e=A.HelioVector('Earth',new Date(F.toUTC(start+j*60)));
   lines.push([e.x,e.y,e.z].join(' '));
  }
  const item=[];
  for(const sat of ['a','b']){
   const mass=[],burst=[];
   for(const day of a.days){
    for(const v of await product(day,'mas1b',sat)){
     if(v[4]!=='00000000'||v[5]!=='00000001')continue;
     assert(v[6]>150&&v[6]<300);mass.push([epoch(v),+v[6]]);
    }
    for(const v of await product(day,'thr1b',sat)){
     if(v[28]!=='00000000')continue;
     const t=epoch(v),on=v.slice(12,20).reduce((s,x)=>s+Number(x),0);
     if(!on)continue;
     let e=burst.at(-1);
     if(!e||t-e.end>300)burst.push(e={start:t,on:0,weighted:0});
     e.end=t;e.on+=on;e.weighted+=on*t;
    }
   }
   assert(mass.length);
   mass.sort((a,b)=>a[0]-b[0]);
   const impulses=burst.map(e=>{
    const t=e.weighted/e.on;
    // Large propellant steps flag possible main-engine or trim events near ACS activity.
    const loss=Math.max(0,...mass.slice(1).map(([u,m],j)=>Math.abs(u-t)<1000&&burst.every(b=>Math.abs(u-b.weighted/b.on)>=Math.abs(u-t))?mass[j][1]-m:0));
    return {step:Math.round((t-start)/15),on_ms:e.on,loss_kg:+loss.toFixed(5),prior:loss>.1?10:loss>.004?.1:.0005};
   }).filter(e=>e.step>0&&e.step<minutes*4);
   item.push({mass,impulses});
   lines.push([mass.length,impulses.length].join(' '));
   for(const [t,m] of mass)lines.push([t-start,m].join(' '));
   for(const e of impulses)lines.push([e.step,e.prior].join(' '));
   for(const [key,prefix] of [['glgm3','l'],['grgm1200a','g']]){
    const fit=base.models[key].arcs[id][sat];
    if(!fit){lines.push(-1);continue;}
    const bin=read(prefix+fit.run+'-'+id+sat+'.bin');
    lines.push([fit.seed,...Array.from({length:6},(_,k)=>bin.readDoubleLE(96*fit.seed+8*k))].join(' '));
   }
  }
  events.push(item);
  const link=[];
  for(const day of a.days){
   const rows=await product(day,'kbr1c','x'),bad=new Set();
   rows.forEach(({v,arc},i)=>{
    const prev=rows[i-1];
    if(Math.abs(v[2])>50||prev&&prev.arc===arc&&Math.abs(v[2]-prev.v[2])>.2*(v[0]-prev.v[0]))
     for(let j=i-2;j<=i+2;j++)bad.add(j);
   });
   let last=null;
   rows.forEach(({v,arc},i)=>{
    if(bad.has(i)){last=null;return;}
    const j=(v[0]-start)/60;
    if(!Number.isInteger(j)||j<0||j>=minutes)return;
    const range=v[1]+v[4]+v[7],rate=v[2]+v[5]+v[8];
    const delta=last&&last.arc===arc&&last.j+1===j?range-last.range:1e20;
    link.push([j,rate,delta]);last={arc,j,range};
   });
  }
  links.push(link);lines.push(link.length,...link.map(r=>r.join(' ')));
 }
 write('joint.in',lines.join('\n')+'\n');
 write('joint-links.json',JSON.stringify(links));
 write('joint-events.json',JSON.stringify(events));
 const manifest=JSON.stringify(sources);
 fs.writeFileSync('research/joint-sources.json',manifest+'\n');
 console.log(hash(read('joint.in')),hash(manifest),sources.length,Math.max(...events.flat().map(e=>e.impulses.length)));
}
prepare().catch(e=>{console.error(e);process.exitCode=1;});
