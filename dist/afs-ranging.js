'use strict';
const AFSRanging=(()=>{
 const defaults={spacing:120,ground_mm:1000,cross_mm:100,laser_mm:25,return_pct:35,bias_pct:10,laser:'earth'};
 const labels=['No tracking','Ground','Inter-satellite','Ground + inter-satellite','Laser','Ground + laser','Inter-satellite + laser','All three','Perfect orbit'];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>a.map((v,d)=>v-b[d]);
 const unit=a=>{const r=Math.sqrt(dot(a,a));return a.map(v=>v/r);};
 const arc=Math.PI/180;
 function validate(p){
  if(!p||Object.keys(p).some(k=>!Object.hasOwn(defaults,k))||![60,120,300,600].includes(p.spacing)||
    !['earth','lunar'].includes(p.laser)||!['ground_mm','cross_mm','laser_mm'].every(k=>p[k]>=.01&&p[k]<=1e6&&Number.isFinite(p[k]))||
    !['return_pct','bias_pct'].every(k=>Number.isFinite(p[k])&&p[k]>=0&&p[k]<=100))
   throw Error('Check the tracking cadence, range precision and percentages.');
  return p;
 }
 function clear(a,b,r){
  const d=sub(b,a),s=Math.min(1,Math.max(0,-dot(a,d)/dot(d,d)));
  return a.reduce((v,x,j)=>v+(x+s*d[j])**2,0)>r*r;
 }
 // Synthetic rotating ground network. Approximate Earth spin axis parallel to lunar north.
 function frame(p,t,F,states,L){
  const earth=L.environment(Date.UTC(2012,3,p.day)+t*1000)[0];
  const rotate=([x,y,z])=>[F.c*x-F.s*y,F.s*x+F.c*y,z];
  const center=rotate(earth.unit).map(v=>v*earth.d),positions=states.map(y=>y.slice(0,3));
  const sites=[[35,0],[-35,120],[40,240]].map(([lat,lon])=>{
   const normal=L.unitSite(lat,lon+360*t/86164);
   return {normal,pos:center.map((v,j)=>v+6371*normal[j])};
  });
  const lunar=[[0,0],[0,90],[0,180],[0,-90],[90,0],[-90,0]].map(([lat,lon])=>{
   const normal=rotate(L.unitSite(lat,lon));return {normal,pos:normal.map(v=>v*L.R)};
  });
  const rows=[];
  function add(kind,j,b,key,peer=-1){
   rows.push({kind,j,peer,distance:Math.hypot(...sub(positions[j],b)),key:kind+'-'+j+'-'+key,u:unit(sub(positions[j],b))});
  }
  for(let j=0;j<positions.length;j++){
   const a=positions[j];
   sites.forEach(({normal,pos},k)=>{
    if(dot(normal,unit(sub(a,pos)))<Math.sin(10*arc)||!clear(a,pos,L.R))return;
    add(1,j,pos,k);
    if(p.tracking.laser==='earth')add(4,j,pos,k);
   });
   if(p.tracking.laser==='lunar')lunar.forEach(({normal,pos},k)=>{
    if(dot(normal,unit(sub(a,pos)))>=Math.sin(10*arc))add(4,j,pos,k);
   });
   // Three directed offsets visit each undirected pair at most once for N >= 15.
   for(const delta of [1,4,7]){
    const peer=(j+delta)%positions.length,b=positions[peer];
    if(clear(a,b,L.R))add(2,j,b,peer,peer);
   }
  }
  return rows;
 }
 function observation(v,k,q){
  const a=k+3*q.j,b=k+3*q.peer,u=q.u;
  return (v[a]-(q.peer<0?0:v[b]))*u[0]+(v[a+1]-(q.peer<0?0:v[b+1]))*u[1]+(v[a+2]-(q.peer<0?0:v[b+2]))*u[2];
 }
 // Scalar Kalman update on the full constellation. The gain is shared across paired trials.
 function update(P,x,n,q,tmp){
  const a=3*q.j,b=3*q.peer,u=q.u;
  for(let i=0,r=0;i<n;i++,r+=n){
   const j=r+a,k=r+b;
   tmp[i]=(P[j]-(b<0?0:P[k]))*u[0]+(P[j+1]-(b<0?0:P[k+1]))*u[1]+(P[j+2]-(b<0?0:P[k+2]))*u[2];
  }
  const inv=1/(q.variance+Math.max(0,observation(tmp,0,q)));
  for(let i=0,r=0;i<n;i++,r+=n){
   const v=tmp[i]*inv;
   if(!v)continue;
   for(let j=0;j<n;j++)P[r+j]-=v*tmp[j];
  }
  for(let j=0,k=0;j<q.values.length;j++,k+=n){
   const w=(q.values[j]-observation(x,k,q))*inv;
   for(let i=0;i<n;i++)x[k+i]+=tmp[i]*w;
  }
 }
 function study(config,geometry,count,random,quantile){
  const space=config.space,engine=space?(typeof module==='object'?require('./afs-space'):AFSSpace):null;
  const common2=((space?.common_mm||0)*.001)**2;
  const p=validate(config.tracking),noise=config.noise,T=noise.trials,N=geometry.length,D=3*count;
  const stride=p.spacing/config.step,M=Math.ceil(N/stride),prior=noise.orbit_mm*.001;
  const truth=new Float64Array(M*T*D),fix=new Float64Array(N*T*8),issue=new Int32Array(N*T).fill(-1);
  const trace=geometry.map((g,i)=>({time_s:i*config.step,archived:g.archived,issue_s:null,tracking_s:null,
   no_tracking_m:null,all_m:null,perfect_m:null}));
  function orbit(trial,i,nodes,shared){
   if(i%stride)return;
   let k=(i/stride*T+trial)*D;
   for(const a of nodes)for(let d=0;d<3;d++)truth[k++]=prior*a.axis[d]+(shared?.[d]||0);
  }
  function record(trial,i,k,x,y,z,b,component,orbitClock){
   const j=trial*N+i;issue[j]=k;fix.set([x,y,z,b,component[6],component[7],component[8],orbitClock],j*8);
  }
  function run(notify){
   const seed=(noise.seed^Math.imul(config.day,0x91e10da5))|0;
   const returns=random(seed),streams=[1,2,4].map(kind=>random(seed^Math.imul(kind,0x85ebca6b)));
   const offsets=new Map(),totals={ground:0,cross:0,laser:0},epochs=[];
   const lasers=space?engine.schedule(space,p.spacing,count,random(seed^0x317e6c15)):null;
   const calibration=random(seed^0x6ebc12a9),biases=new Map();
   let optical=0;
   const groundKeys=['ground','cross','laser'];
   for(let m=0;m<M;m++){
    const locked=lasers?.(geometry[m*stride].ranges);
    const rows=[],counts=[0,0,0];
    for(const q of geometry[m*stride].ranges){
     if(q.kind===4&&returns.uniform()>=p.return_pct/100)continue;
     const id=Math.log2(q.kind),key=groundKeys[id],r=streams[id],sigma=p[key+'_mm']*.001;
     totals[key]++;counts[id]++;
     if(space&&id===1){
      if(!biases.has(q.key))biases.set(q.key,Float64Array.from({length:T},calibration.normal));
      if(!offsets.has(q.key))offsets.set(q.key,Float64Array.from({length:T},()=>r.normal()*p.bias_pct/100));
      const base=Float64Array.from({length:T},(_,a)=>observation(truth,(m*T+a)*D,q));
      const noise=Float64Array.from(offsets.get(q.key),v=>v+r.normal());
      if(locked.has(q.key))optical++;
      rows.push({...q,base,noise,calibration:biases.get(q.key),optical:locked.has(q.key)});
      continue;
     }
     if(!offsets.has(q.key))offsets.set(q.key,Float64Array.from({length:T},()=>r.normal()*sigma*p.bias_pct/100));
     const bias=offsets.get(q.key);
     const values=Float64Array.from({length:T},(_,a)=>observation(truth,(m*T+a)*D,q)+bias[a]+sigma*r.normal());
     rows.push({...q,values,variance:sigma*sigma});
    }
    epochs.push({rows,counts});
   }
   const decay=Math.exp(-p.spacing/(3600*noise.correlation_h)),qvar=prior**2*(1-decay**2);
   const shrink=Float64Array.from({length:N},(_,i)=>Math.exp(-i*config.step/(3600*noise.correlation_h)));
   const samples=epochs.map(({counts},m)=>({time_s:m*p.spacing,ground:counts[0],cross:counts[1],laser:counts[2]}));
   const obs=config.validation?(typeof module==='object'?require('./lro-validation'):LROValidation):null;
   const enu=obs?new Float64Array(3*N*T):null;
   const summary=[],trials=[],assisted=geometry.filter(g=>g.valid&&g.archived).length;
   const plans=[0,1,2,4,3,5,6,7,8].map(mask=>({mask})),technologyRows=[];
   if(space){
    const tech=engine.technologies(p.cross_mm);
    for(const row of plans)if(row.mask&2)row.tech=tech.at(-1);
    for(const item of tech.slice(0,-1))for(const mask of [2,7])plans.push({mask,tech:item,extra:true});
   }
   for(const [index,{mask,tech,extra}] of plans.entries()){
    notify(index/plans.length);
    const estimated=mask>0&&mask<8,solution=estimated?new Float64Array(truth.length):null;
    const P=new Float64Array(D*D),x=new Float64Array(T*D),tmp=new Float64Array(D);
    for(let j=0;j<D;j++)P[j*D+j]=prior**2;
    // Shared translation covariance has identical same-axis blocks for every spacecraft.
    if(common2)for(let j=0;j<D;j++)for(let k=j%3;k<D;k+=3)P[j*D+k]+=common2;
    let square=0;
    for(let m=0;m<M;m++){
     if(estimated){
      if(m){
       for(let j=0;j<P.length;j++)P[j]*=decay*decay;
       for(let j=0;j<D;j++)P[j*D+j]+=qvar;
       if(common2)for(let j=0;j<D;j++)for(let k=j%3;k<D;k+=3)P[j*D+k]+=common2*(1-decay*decay);
       for(let j=0;j<x.length;j++)x[j]*=decay;
      }
      for(const q of epochs[m].rows)if(mask&q.kind){
       const row=tech?engine.adjust(q,tech,space):q;
       if(row)update(P,x,D,row,tmp);
      }
      solution.set(x,m*T*D);
     }
     let sum=0;
     if(mask!==8)for(let j=0;j<x.length;j++)sum+=(truth[m*T*D+j]-x[j])**2;
     samples[m]['axis_rms_'+(extra?tech.id+'_':'')+mask+'_m']=Math.sqrt(sum/x.length);
     square+=sum;
    }
    const pos=[],orb=[],clock=[],hybrid=[];
    let meter=0,cm=0,am=0,ac=0,peak=0;
    for(let t=0;t<T;t++){
     let good=0,fine=0;
     for(let i=0;i<N;i++){
      const index=t*N+i,k=issue[index];if(k<0)continue;
      const j=index*8,g=geometry[i],m=Math.floor(k/stride),scale=shrink[i-m*stride];
      let east=0,north=0,up=0,time=0;
      if(estimated)for(const l of g.links){
       const a=(m*T+t)*D+3*l.j,u=l.u,v=l.col;
       const bias=scale*(u[0]*solution[a]+u[1]*solution[a+1]+u[2]*solution[a+2]);
       east+=v[0]*bias;north+=v[1]*bias;up+=v[2]*bias;time+=v[3]*bias;
      }
      if(mask===8){east=fix[j+4];north=fix[j+5];up=fix[j+6];time=fix[j+7];}
      if(enu&&mask===2&&!extra){
       enu[3*index]=fix[j]-east;enu[3*index+1]=fix[j+1]-north;enu[3*index+2]=fix[j+2]-up;
      }
      const error=Math.hypot(fix[j]-east,fix[j+1]-north,fix[j+2]-up);
      pos.push(error);orb.push(Math.hypot(fix[j+4]-east,fix[j+5]-north,fix[j+6]-up));
      clock.push(Math.abs(fix[j+3]-time)/.000299792458);
      good+=+(error<=1);fine+=+(error<=.01);peak=Math.max(peak,error);
      if(g.archived){hybrid.push(error);am+=+(error<=1);ac+=+(error<=.01);}
      if(t===0&&!extra){
       trace[i].issue_s=k*config.step;trace[i].tracking_s=m*p.spacing;
       if(mask===0)trace[i].no_tracking_m=error;
       if(mask===7)trace[i].all_m=error;
       if(mask===8)trace[i].perfect_m=error;
      }
     }
     meter+=good;cm+=fine;
     trials.push({mask,network:labels[mask],...(space?{technology:tech?.id||'control'}:{}),trial:t+1,meter_pct:100*good/N,cm_pct:100*fine/N});
    }
    const total=N*T,archive=assisted*T;
    const row={mask,network:labels[mask],axis_rms_m:Math.sqrt(square/truth.length),
     orbit_p95_m:quantile(orb),p95_m:quantile(pos),peak_m:pos.length?peak:null,clock_p95_ps:quantile(clock),
     fixes:pos.length,scheduled:total,archive_scheduled:archive,archive_p95_m:quantile(hybrid),
     meter_pct:100*meter/total,cm_pct:100*cm/total,archive_meter_pct:archive?100*am/archive:null,archive_cm_pct:archive?100*ac/archive:null,
     meter_pass:archive>0&&meter>=.95*total&&am>=.95*archive,cm_pass:archive>0&&cm>=.95*total&&ac>=.95*archive};
    if(!extra)summary.push(row);
    if(tech&&(mask===2||mask===7))technologyRows.push({...row,tech});
   }
   const validation=obs?.reduce(config);
   if(validation)validation.stress=obs.stress(config,validation,geometry,issue,enu);
   return {model:'afs-ranging-1',...(validation?{validation}:{}),totals,summary,samples,trace,trials,
    ...(space?{space:engine.report(technologyRows,{...totals,optical})}:{})};
  }
  return {orbit,record,run};
 }
 function preset(key,R){
  const tracking={...defaults},noise={...R.defaults};
  if(key==='precision'){
   Object.assign(noise,R.profiles.precise,{orbit_mm:350});
   tracking.cross_mm=20;
  }else if(key==='frontier'){
   Object.assign(noise,R.profiles.stretch,{orbit_mm:4});
   Object.assign(tracking,{laser:'lunar',laser_mm:1,return_pct:80,cross_mm:.5,spacing:60});
  }
  return {noise,tracking};
 }
 return {defaults,labels,validate,clear,frame,observation,update,study,preset};
})();
if(typeof module==='object')module.exports=AFSRanging;
