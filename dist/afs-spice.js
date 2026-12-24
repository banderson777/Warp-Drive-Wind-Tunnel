'use strict';
const AFSSpice=(()=>{
 const node=typeof module==='object',index=node?require('./afs-spice-index'):SpiceIndex;
 const ok=(b,msg='Invalid SPICE kernel data.')=>{if(!b)throw Error(msg);};
 const block=2097152,day=86400000;
 const {names,ids}=node?require('./afs-fleet'):AFSFleet;
 const targets=key=>key==='spice-all'?['lro','grailA','grailB']:[key.slice(6)];
 const base='https://naif.jpl.nasa.gov/pub/naif/';
 const url=file=>file.startsWith('art002_')?base+'ARTEMIS/kernels/spk/'+file:base+'pds/data/'+(file.startsWith('lrorg')?'lro-l-spice-6-v1.0/lrosp_1000':'grail-l-spice-6-v1.0/grlsp_1000')+'/data/spk/'+file;
 // naif0012.tls DELTET terms, valid for the supported archive dates.
 function et(ms){
  const tt=ms/1000-946728000+32.184+34+(ms>=Date.UTC(2012,6))+(ms>=Date.UTC(2015,6))+(ms>=Date.UTC(2017,0));
  let t=tt;
  for(let k=0;k<3;k++){
   const m=6.239996+1.99096871e-7*t;
   t=tt+.001657*Math.sin(m+.01671*Math.sin(m));
  }
  return t;
 }
 const unpack=text=>new DataView(Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer);
 const angles=unpack(index.pck.bytes);
 function frame(t){
  const i=Math.floor((t-index.pck.start)/691200)*256;
  ok(i>=0&&i+256<=angles.byteLength,'Lunar frame outside the DE421 orientation archive.');
  const x=(t-angles.getFloat64(i,true))/angles.getFloat64(i+8,true);
  const angle=k=>{
   let b=0,c=0;
   for(let j=9;j>0;j--){const a=2*x*b-c+angles.getFloat64(i+16+80*k+8*j,true);c=b;b=a;}
   return x*b-c+angles.getFloat64(i+16+80*k,true);
  };
  const a=angle(0),b=angle(1),c=angle(2),A=Math.cos(a),B=Math.cos(b),C=Math.cos(c),u=Math.sin(a),v=Math.sin(b),w=Math.sin(c);
  // Passive 3-1-3 rotation, inertial velocity resolved in principal-axis coordinates.
  return state=>{
   for(const j of [0,3]){
    const x=state[j],y=state[j+1],z=state[j+2],i=A*x+u*y,h=A*y-u*x,k=B*h+v*z;
    state[j]=C*i+w*k;state[j+1]=C*k-w*i;state[j+2]=B*z-v*h;
   }
   return state;
  };
 }
 function lower(n,time,t){
  let a=0,b=n;
  while(a<b){const m=(a+b)>>1;if(time(m)<t)a=m+1;else b=m;}
  return Math.min(n-1,a);
 }
 // SPK type 13. Repeated-node divided differences include the velocity constraints.
 function hermite(t,n,nodes,time,value){
  const start=Math.max(0,Math.min(n-nodes,lower(n,time,t)-Math.floor(nodes/2)));
  const d=new Float64Array(nodes*2),x=new Float64Array(nodes*2),y=[];
  for(let k=0;k<d.length;k++)x[k]=time(start+(k>>1))-t;
  for(let axis=0;axis<3;axis++){
   for(let k=0;k<d.length;k++)d[k]=value(start+(k>>1),axis);
   for(let order=1;order<d.length;order++)
    for(let i=d.length-1;i>=order;i--)d[i]=order===1&&(i%2)?value(start+(i>>1),axis+3):(d[i]-d[i-1])/(x[i]-x[i-order]);
   let pos=0,vel=0;
   for(let j=d.length-1;j>=0;j--){vel=pos-x[j]*vel;pos=d[j]-x[j]*pos;}
   y[axis]=pos;y[axis+3]=vel;
  }
  return y;
 }
 function segments(bytes,target=-85,center=301){
  const b=new DataView(bytes),ascii=i=>String.fromCharCode(...new Uint8Array(bytes,i,8));
  ok(ascii(0)==='DAF/SPK '&&['BIG-IEEE','LTL-IEEE'].includes(ascii(88)));
  const le=ascii(88)==='LTL-IEEE',int=i=>b.getInt32(i,le),real=i=>b.getFloat64(i,le);
  ok(int(8)===2&&int(12)===6);
  let rec=int(76);const seen=new Set(),rows=[];
  while(rec){
   ok(!seen.has(rec)&&rec>0&&rec*1024<=bytes.byteLength);seen.add(rec);
   const at=1024*(rec-1),n=real(at+16);rec=real(at);ok(n>=0&&n<=25);
   for(let j=0;j<n;j++){
    const o=at+24+j*40;
    if(int(o+16)!==target)continue;
    ok(int(o+20)===center&&int(o+24)===1&&int(o+28)===13,'Expected J2000 type 13 states in the declared frame.');
    const a=8*(int(o+32)-1),z=8*int(o+36),count=real(z-8),nodes=real(z-16)+1;
    ok(nodes>=2&&nodes<=16&&count>=nodes&&a+count*56<=z);
    const time=i=>real(a+48*count+8*i),value=(i,k)=>real(a+48*i+8*k);
    rows.push({a:real(o),b:real(o+8),get:t=>hermite(t,count,nodes,time,value)});
   }
  }
  return rows;
 }
 // SPK type 1 modified difference arrays. Integrate the difference basis for each component.
 function mda(bytes){
  const b=new DataView(bytes),at=i=>b.getFloat64(i*8,false),n=at(bytes.byteLength/8-1);
  ok(Number.isInteger(n)&&n>0&&72*n+1<=bytes.byteLength/8);
  return t=>{
   const i=lower(n,j=>at(71*n+j),t),f=j=>at(71*i+j),h=t-f(0),m=f(67);
   ok(m>=3&&m<=15);
   const w=Array.from({length:m},(_,j)=>1/(j+1)),y=[];
   for(let k=m-1;k>=1;k--){
    for(let j=0;j<Math.min(m-k,m-2);j++)
      w[k+j]=((h+(j?f(j):0))*w[k+j-1]-h*w[k+j])/f(j+1);
    if(k>2)continue;
    for(let axis=0;axis<3;axis++){
     let integral=0;
     for(let j=f(68+axis)-1;j>=0;j--)integral+=f(22+axis*15+j)*w[j+k-1];
     const v=f(17+2*axis);
     if(k===2)y[axis]=f(16+2*axis)+h*(v+h*integral);else y[3+axis]=v+h*integral;
    }
   }
   return y;
  };
 }
 const date=d=>Date.UTC(+d.slice(0,4),0,+d.slice(4));
 const lroFiles=index.lro.map(file=>({file,a:date(file.slice(6,13)),b:date(file.slice(14,21))}));
 async function getBlock(file,i){
  const path='/spice-data/'+file+'/'+i;
  const res=await fetch(path,{credentials:'omit',signal:AbortSignal.timeout(35000)});
  if(!res.ok)throw Error('NAIF download failed for '+file+' (HTTP '+res.status+').');
  const b=await res.arrayBuffer(),size=Number(res.headers.get('X-Kernel-Size'));
  ok(size>0&&b.byteLength===Math.min(block,size-block*i),'Incomplete kernel response for '+file+'.');
  return {b,size};
 }
 function times(p,epochs){
  const list=[0];
  for(let i=1;i<epochs.length;i++){
   const t=epochs[i-1],dt=epochs[i]-t,n=Math.ceil(dt/30);
   for(let j=1;j<=n;j++)list.push(j===n?epochs[i]:t+j*dt/n);
  }
  return list;
 }
 async function load(p,epochs,notify=()=>{},fetcher=getBlock,backup){
  const joint=p.orbitSource==='spice-fleet',keys=joint?p.fleet:targets(p.orbitSource),ts=times(p,epochs),time=ts.map(t=>et(p.utc+t*1000)),tracks={},files=new Set();
  const first=time[0],last=time.at(-1),cache=new Map();
  let bytes=0,mode='NAIF SPK';
  const vectors=[],extra=keys.some(k=>['capstone','orion1','orion2','p1','p2'].includes(k));
  const snapshots=extra?(node?require('./afs-fleet-data'):(importScripts('afs-fleet-data.js'),FleetData)):null;
  function sample(key){
   const series=snapshots[key].find(s=>p.utc>=s.epoch&&p.utc+p.hours*3600000<=s.epoch+s.span*1000);
   ok(series,'No continuous vector coverage for '+key+'.');
   const v=unpack(series.bytes),count=v.byteLength/28;
   vectors.push({body:key,source:series.url,sha256:series.sha256,interval_s:series.step});
   return t=>hermite((p.utc-series.epoch)/1000+t,count,key==='earth'?4:2,k=>v.getInt32(k*28,true),
    (k,j)=>v.getInt32(k*28+4+4*j,true)/(j<3?series.scale:1e8));
  }
  async function chunk(file,i){
   const k=file+'/'+i;
   files.add(file);
   if(cache.has(k))return cache.get(k);
   notify('Retrieving '+file+' · '+(bytes/1048576).toFixed(1)+' MiB read');
   const result=await fetcher(file,i);
   bytes+=result.b.byteLength;
   cache.set(k,result);if(cache.size>5)cache.delete(cache.keys().next().value);
   return result;
  }
  async function span(file,start,end){
   const bytes=new Uint8Array(end-start);
   for(let i=Math.floor(start/block);i*block<end;i++){
    const {b}=await chunk(file,i),a=Math.max(0,start-i*block),z=Math.min(b.byteLength,end-i*block);
    ok(z>a,'Missing kernel range.');
    bytes.set(new Uint8Array(b,a,z-a),i*block+a-start);
   }
   return bytes.buffer;
  }
  function put(track,i,v){
   const r=Math.hypot(v[0],v[1],v[2]);
   ok(r>1739&&r<(joint?175000:10000)&&v.every(Number.isFinite),'Invalid or non-orbital spacecraft state. Choose another interval.');
   track.set(frame(time[i])(v),6*i);
  }
  async function online(key,track){
   const rows=[];
   let earth;
   if(['capstone','orion1','p1','p2'].includes(key)){
    const vector=sample(key);
    for(let i=0;i<time.length;i++)put(track,i,vector(ts[i]));
    return;
   }
   if(key==='orion2'){
    earth=sample('earth');
    for(const file of ['art002_rec_260402_260410_jsc_bet_revf_gapfill.bsp','art002_rec_260402_260410_jsc_bet_revf.bsp']){
     const {size}=await chunk(file,0);
     ok(size<=6500000);
     rows.push(...segments(await span(file,0,size),-24,399));
    }
   }else if(key==='lro'){
    for(const {a,b,file} of lroFiles){
     if(b<p.utc||a>p.utc+p.hours*3600000)continue;
     const {size}=await chunk(file,0);
     ok(size<=20000000);
     rows.push(...segments(await span(file,0,size)));
    }
   }else{
    for(const [file,meta] of Object.entries(index.grail)){
     for(const [a,b,id,i,j] of meta)if(id===ids[key]&&last>=a&&first<=b)rows.push({a,b,file,i,j});
    }
   }
   // Respect later segment priority. Check continuous coverage, including between reported epochs.
   let edge=first;
   for(const {a,b} of [...rows].sort((x,y)=>x.a-y.a))if(a<=edge&&b>edge)edge=b;
   ok(edge>=last,names[key]+' has a kernel gap near '+new Date(p.utc+1000*(edge-first)).toISOString()+'. Choose a shorter window.');
   rows.reverse();let current,read;
   for(let i=0;i<time.length;i++){
    const t=time[i];
    if(!current||t>current.b||t>=current.next){
     const j=rows.findIndex(r=>r.a<=t&&t<=r.b);
     ok(j>=0,'Missing SPK coverage.');
     current=rows[j];current.next=Math.min(Infinity,...rows.slice(0,j).filter(r=>r.a>t).map(r=>r.a));
     read=current.get||mda(await span(current.file,(current.i-1)*8,current.j*8));
    }
    const y=read(t);
    if(earth){const center=earth(ts[i]);for(let j=0;j<6;j++)y[j]+=center[j];}
    put(track,i,y);
   }
  }
  async function run(){
   for(const key of keys){
    const track=tracks[key]=new Float64Array(6*ts.length);
    await online(key,track);
   }
  }
  try{
   if(p.spiceCache==='week')throw Error('Using pinned study archive.');
   await run();
  }catch(error){
   if(extra)throw Error(error.message+' Mission stopped. Check the shared dates and try again.');
   if(p.utc<Date.UTC(2012,3,1)||p.utc+p.hours*3600000>Date.UTC(2012,3,8)||p.spiceCache==='naif')
    throw Error(error.message+' No synthetic substitution. Retry or use the 1–8 April 2012 replay.');
   const week=backup?backup():node?require('./afs-spice-week'):(typeof SpiceWeek==='undefined'?(importScripts('afs-spice-week.js'),SpiceWeek):SpiceWeek);
   mode='Bundled CSPICE week';files.clear();
   for(const key of keys){
    const track=tracks[key]=new Float64Array(6*ts.length);
    const v=unpack(week.vectors[ids[key]]);
    files.add(key==='lro'?'lrorg_2012076_2012169_v01.bsp':'grail_120301_120529_nav_v01.bsp');
    const count=v.byteLength/24,tags=Array.from({length:count},(_,k)=>et(Date.UTC(2012,3,1)+(k-4)*30000));
    const arcs=key==='lro'?[]:Object.values(index.grail)[0].filter(r=>r[2]===ids[key]);
    // Restrict each interpolation stencil to the active navigation segment.
    time.forEach((t,i)=>{
     const arc=arcs.find(r=>t>=r[0]&&t<=r[1]);
     const lo=arc?lower(count,k=>tags[k],arc[0]):0;
     let hi=arc?lower(count,k=>tags[k],arc[1]):count-1;
     if(arc&&tags[hi]>arc[1])hi--;
     const points=hi-lo+1;
     ok(points>=2,'Insufficient cached states on this arc.');
     put(track,i,hermite(t,points,Math.min(4,points),k=>tags[lo+k],(k,j)=>v.getInt32(24*(lo+k)+4*j,true)*(j<3?1e-6:1e-9)));
    });
   }
  }
  if(extra)mode=files.size?(vectors.some(v=>v.body!=='earth')?'NAIF SPK + JPL Horizons':'NAIF SPK + DE440s'):'JPL Horizons archive';
  return {ts,tracks,keys,meta:{mode,...(joint?{joint,vectors}:{}),targets:keys.map(k=>({name:names[k],id:ids[k]})),files:[...files].map(url),
    orientation:base+'generic_kernels/pck/moon_pa_de421_1900-2050.bpc',pck_sha256:index.pck.sha256,
    leapSeconds:base+'generic_kernels/lsk/naif0012.tls',frame:'MOON_PA_DE421',samples:ts.length,bytes}};
 }
 // Convert inertial vectors from principal axes to the simulator frame at each integration point.
 function integrate(data,env,derivative){
  const {ts,tracks,keys}=data;
  const sums=keys.map(()=>[0,0]),prev=keys.map(()=>[0,0]),states=keys.map(()=>Array(8).fill(0));
  let i=0;
  return (t,F)=>{
   while(i<ts.length&&ts[i]<=t){
    const E=ts[i]===t?F:env(ts[i]),h=i?(ts[i]-ts[i-1])/2:0;
    for(let j=0;j<keys.length;j++){
     const v=tracks[keys[j]],y=states[j],k=[];
     for(const q of [0,3]){
      const a=6*i+q;
      y[q]=E.c*v[a]-E.s*v[a+1];y[q+1]=E.s*v[a]+E.c*v[a+1];y[q+2]=v[a+2];
     }
     derivative(y,E,k,true);
     for(let u=0;u<2;u++){
      sums[j][u]+=h*(prev[j][u]+k[6+u]);prev[j][u]=k[6+u];y[6+u]=sums[j][u];
     }
    }
    i++;
   }
   ok(ts[i-1]===t,'SPICE schedule mismatch.');
   F.spice=states;
  };
 }
 return {et,frame,hermite,segments,mda,load,integrate,names,targets,block,getBlock};

})();
if(typeof module==='object')module.exports=AFSSpice;
