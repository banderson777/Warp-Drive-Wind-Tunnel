'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const S=require('../dist/afs-spice'),A=require('../dist/astronomy.browser.min'),K=require('../dist/kepler-fit'),F=require('../dist/flight-lab');
const {ephemeris}=require('./sband.cjs'),model=require('../dist/afs-grail-data').models.grgm1200a;
const dir=process.argv[2],read=n=>fs.readFileSync(path.join(dir,n)),write=(n,data)=>fs.writeFileSync(path.join(dir,n),data);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const lp='gglp_glgm3150_sha.tab',url='https://pds-geosciences.wustl.edu/lunar/lp-l-rss-5-glgm3_gravity-v1/lp_1201/data/shadr/'+lp;
async function prepare(){
 if(!fs.existsSync(path.join(dir,lp))){
  const r=await fetch(url);assert(r.ok);write(lp,Buffer.from(await r.arrayBuffer()));
 }
 const tab=read(lp),lines=tab.toString().trim().split(/\r?\n/),header=lines.shift().split(',').map(Number);
 assert.equal(header[0],1738000);assert.deepEqual(header.slice(3,6),[150,150,1]);
 assert.equal(hash(tab),'c8329d8cdfc62e92b9731e0053fe328959bba63444648283bc7df21d42266de4');
 const coeff=[];
 for(const l of lines){
  const [n,m,c,s]=l.split(',').map(Number);
  assert.equal(n*(n+1)+2*m-6,coeff.length);assert(Number.isFinite(c+s));coeff.push(c,s);
 }
 assert.equal(coeff.length,151*152-6);
 const fields={glgm3:{degree:150,gm:header[1]*1e-9,coeff},grgm1200a:model};
 for(const [name,g] of Object.entries(fields))write(name+'.field',[g.degree,g.gm,...g.coeff].join(' '));
 const de=read('de440s.bsp'),moon=ephemeris(de);
 assert.equal(hash(de),require('./orbit-sources.json').kernel);
 const survey=require('../dist/grail-tracking.json'),orbits=require('../dist/grail-orbits.json');
 assert.equal(survey.index,orbits.index);
 const windows=survey.rows.map(([key,n],i)=>{
  assert.equal(orbits.rows[i][0],key);
  const start=Number(key.split('/')[1]);return {key,start,n,mid:start+(n-1)*30,i};
 });
 const dates=[...new Set(windows.map(w=>w.key.slice(0,10)))],arcs=[];
 for(const phase of [dates.slice(0,90),dates.slice(90)]){
  for(let i=0;i<phase.length;i+=3){
   const days=phase.slice(i,i+3),w=windows.filter(r=>days.includes(r.key.slice(0,10)));
   const start=Math.floor(S.et(Date.parse(days[0]))/60)*60;
   const minutes=days.length*1440,mid=start+minutes*30;
   assert(w.every(r=>r.start>=start&&r.start+(r.n-1)*60<=start+minutes*60));
   arcs.push({id:arcs.length,days,start,minutes,mid,indices:w.map(r=>r.i)});
  }
 }
 assert.equal(arcs.length,66);
 const streams=['a','b'].map(id=>JSON.parse(read('od-'+id+'.json')));
 const refined=process.argv[3]==='refine',shift=+(process.argv[4]||0),plane=refined?require('./plane-seeds.cjs').planes(dir,arcs):null;
 if(plane)console.log(plane);
 const linesOut=[String(arcs.length)];
 for(const arc of arcs){
  const {id,mid,start,minutes}=arc;
  linesOut.push([id,start,minutes].join(' '));
  // Sample the inertial-to-principal-axis rotation and external tidal tensor every five minutes.
  for(let j=0;j<=minutes;j+=5){
   const t=start+60*j,rot=S.frame(t),r=[0,1,2].map(k=>rot([+(k===0),+(k===1),+(k===2),0,0,0]).slice(0,3));
   const m=moon(t).slice(0,3),e=A.HelioVector('Earth',new Date(F.toUTC(t)));
   const sun=[e.x,e.y,e.z].map((v,k)=>v*149597870.7+m[k]);
   const tide=Array(9).fill(0);
   for(const [v,mu] of [[m,398600.435507],[sun,132712440041.28]]){
    const d=Math.hypot(...v);
    for(let a=0;a<3;a++)for(let b=0;b<3;b++)tide[3*a+b]+=mu/d**3*(3*v[a]*v[b]/d**2-Number(a===b));
   }
   linesOut.push([...r.flat(),...tide].join(' '));
  }
  for(const who of [0,1]){
   // Seed selection uses training fit properties only. No test scores or GNV states.
   const candidates=arc.indices.map(i=>{
    const w=windows[i],row=orbits.rows[i][4+who],q=row[6];
    return q&&{q,t:w.mid,score:Math.abs(w.mid-mid)/43200+row[3]+10*Math.abs(q[5]-Math.PI/2)+40/row[0]};
   }).filter(Boolean).sort((a,b)=>a.score-b.score);
   const train=streams[who].filter(r=>r.kind==='fit'&&r.t>=start&&r.t<start+minutes*60);
   const seed=(plane&&train.length&&require('./plane-seeds.cjs').initialize(plane,train,mid+shift*3600))||candidates[0];
   let state=Array(6).fill(0),step=minutes>>1;
   if(seed){
    step=Math.round((seed.t-start)/60);
    const z=K.state(seed.q,start+step*60-seed.t),rot=S.frame(seed.frame??seed.t);
    const cols=[0,1,2].map(k=>rot([+(k===0),+(k===1),+(k===2),0,0,0]).slice(0,3));
    state=[0,3].flatMap(off=>cols.map(c=>c.reduce((s,x,i)=>s+x*z[off+i],0)));
   }
   linesOut.push([step,...state,train.length].join(' '));
   for(const r of train)linesOut.push([r.t-start,r.y,...r.g].join(' '));
  }
 }
 write('multi.in',linesOut.join('\n')+'\n');
 const meta={plane,index:survey.index,lp:url,lpHash:hash(tab),grgmHash:hash(JSON.stringify(model)),trainingHash:hash(read('multi.in')),arcs};
 write('multi-meta.json',JSON.stringify(meta));
 write('multi-meta-'+(refined?shift:'base')+'.json',JSON.stringify(meta));
 console.log(arcs.length,meta.lpHash,meta.trainingHash);
}
prepare().catch(e=>{console.error(e);process.exitCode=1;});
