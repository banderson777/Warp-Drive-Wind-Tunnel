'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {hash}=require('./build-multiday.cjs'),planes=require('./plane-seeds.cjs'),S=require('../dist/afs-spice'),K=require('../dist/kepler-fit');
const old=require('../dist/joint-orbits.json'),initial=require('../dist/multiday.json'),survey=require('../dist/grail-tracking.json');
const dir=process.argv[2],read=f=>fs.readFileSync(path.join(dir,f)),json=f=>JSON.parse(read(f)),write=(f,x)=>fs.writeFileSync(path.join(dir,f),x);
const meta=json('multi-meta.json'),events=json('joint-events.json'),links=json('joint-links.json');
const streams=['a','b'].map(id=>json('od-'+id+'.json').filter(r=>r.kind==='fit'));
assert.equal(hash(read('multi.in')),old.training[2]);assert.equal(hash(read('joint.in')),old.training[3]);
const multi=read('multi.in').toString().trim().split(/\r?\n/),extra=read('joint.in').toString().trim().split(/\r?\n/);
let i=1,j=0;
const arcs=[],out=[],forces=[],rates=[];
function cuts(a){
 if(Object.values(old.models).every(m=>m.arcs[a.id].a&&m.arcs[a.id].b))return [[0,a.minutes,'continuous']];
 const burns=events[a.id].flatMap(x=>x.impulses).map(e=>({t:e.step/4,scale:e.prior}));
 const major=burns.filter(b=>b.scale>1);
 const minor=burns.filter(b=>Math.min(b.t,a.minutes-b.t)>=1080).sort((x,y)=>y.scale-x.scale||Math.abs(x.t-a.minutes/2)-Math.abs(y.t-a.minutes/2));
 const mark=major.length?major.reduce((s,e)=>s+e.t,0)/major.length:minor[0]?.t??a.minutes/2;
 const reason=major.length?'large burn':minor.length?'thruster cluster':'midpoint';
 const cut=5*Math.round(mark/5),guard=major.length?10:minor.length?5:0;
 return [[0,cut-guard,reason],[cut+guard,a.minutes,reason]];
}
function guess(q,t,reference,start){
 const seed=Math.round((t-start)/60),pv=K.state(q,start+seed*60-t),rot=S.frame(reference);
 const axes=[0,1,2].map(k=>rot([+(k===0),+(k===1),+(k===2),0,0,0]).slice(0,3));
 return [seed,...[0,3].flatMap(off=>axes.map(c=>c.reduce((s,x,k)=>s+x*pv[off+k],0)))];
}
for(const a of meta.arcs){
 const {id,start,minutes}=a;
 assert.equal(+multi[i++].split(' ')[0],id);assert.equal(+extra[j++],id);
 const env=multi.slice(i,i+minutes/5+1),sun=extra.slice(j,j+minutes/5+1);
 i+=env.length;j+=sun.length;
 for(let sat=0;sat<2;sat++){
  i+=1+Number(multi[i].split(' ').at(-1));
  const [m,b]=extra[j++].split(' ').map(Number);
  j+=m+b+2;
 }
 j+=1+Number(extra[j]);
 const parts=cuts(a);
 for(const [lo,hi,reason] of parts){
  const seg={id:arcs.length,parent:id,start:start+lo*60,minutes:hi-lo,reason,lo,hi,indices:[],cross:[]};
  const left=seg.start,right=start+hi*60;
  for(const r of a.indices){
   const [key,n]=survey.rows[r],u=+key.split('/')[1],v=u+(n-1)*60;
   if(parts.length>1&&((u+v)/2>=start+(parts[0][1]+parts[1][0])*30)!==(lo>0))continue;
   seg.indices.push(r);
   if(u<left||v>right)seg.cross.push(r);
  }
  seg.days=[...new Set(seg.indices.map(k=>survey.rows[k][0].slice(0,10)))];assert(seg.days.length);
  arcs.push(seg);out.push([seg.id,left,seg.minutes,lo].join(' '));
  for(let k=lo/5;k<=hi/5;k++)out.push(env[k]+' '+sun[k]);
  const aux=[];
  for(let sat=0;sat<2;sat++){
   const key=sat?'b':'a',src=events[id][sat],train=streams[sat].filter(r=>r.t>=left&&r.t<right);
   const mass=[src.mass.filter(([t])=>t<=left).at(-1)??src.mass[0],...src.mass.filter(([t])=>t>left&&t<right)];
   const impulses=src.impulses.filter(e=>e.step>lo*4&&e.step<hi*4).map(e=>({...e,step:e.step-lo*4}));
   aux.push({mass,impulses});
   out.push(train.length,...train.map(r=>[r.t-left,r.y,...r.g,r.id].join(' ')),mass.length, ...mass.map(([t,m])=>[t-left,m].join(' ')),impulses.length,...impulses.map(e=>[e.step,e.prior].join(' ')));
   const seeds=[];
   if(parts.length>1){
    for(const fraction of [.5,.25,.75,.1,.9]){
     const q=planes.initialize(meta.plane,train,left+(right-left)*fraction);
     if(q)seeds.push(guess(q.q,q.t,q.frame,left));
    }
    for(const k of seg.indices){
     const [,n]=survey.rows[k],t=+survey.rows[k][0].split('/')[1]+30*(n-1),q=require('../dist/grail-orbits.json').rows[k][4+sat][6];
     if(q&&t>=left&&t<right)seeds.push(guess(q,t,t,left));
    }
   }
   for(const [field,p] of [['glgm3','l'],['grgm1200a','g']]){
    const fit=initial.models[field].arcs[id][key],options=seeds.slice();
    if(fit){
     const k=parts.length===1?fit.seed:Math.floor((lo+hi)/2),bin=read(p+fit.run+'-'+id+key+'.bin');
     options.unshift([k-lo,...Array.from({length:6},(_,l)=>bin.readDoubleLE(k*96+8*l))]);
    }
    out.push(options.length,...options.map(o=>o.join(' ')));
   }
  }
  forces.push(aux);
  const pairs=links[id].filter(([k])=>k>=lo&&k<hi).map(([k,v,d])=>[k-lo,v,k===lo?1e20:d]);
  rates.push(pairs);out.push(pairs.length,...pairs.map(v=>v.join(' ')));
 }
}
assert.equal(i,multi.length);assert.equal(j,extra.length);
assert.deepEqual(arcs.flatMap(a=>a.indices),survey.rows.map((_,k)=>k));
write('segments.in',[arcs.length,...out].join('\n')+'\n');
write('segment-meta.json',JSON.stringify({arcs,forces,rates}));
console.log(arcs.length,arcs.flatMap(a=>a.cross).length,hash(read('segments.in')));
