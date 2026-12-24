'use strict';
const JointFilter=(()=>{
 const node=typeof module==='object',P=node?require('./precision'):Precision,E=node?require('./error-study'):ErrorStudy;
 const defaults={radial:0.5,speed:150,alpha:.15,burst:8,start:30,duration:25,outage:0,scale:1,trials:32};
 const ranges={radial:[.001,1000],speed:[.001,1e6],alpha:[0,1],burst:[1,50],start:[0,100],duration:[0,100],outage:[0,1440],scale:[0,2],trials:[1,128]};
 function validate(k){
  if(!k||Object.keys(k).length!==Object.keys(defaults).length||!Number.isInteger(k.trials)||!Number.isInteger(k.outage)||
    Object.entries(ranges).some(([key,[lo,hi]])=>!Number.isFinite(k[key])||k[key]<lo||k[key]>hi))throw Error('Check the joint filter settings.');
  return k;
 }
 const c=299792458,h=60*1.6e12/c**2,v=-60*1650e9/c**2;
 const names=['Calibrated','Clock only','Fixed joint','Adaptive joint'];
 const matrix=(n,m=n)=>Array.from({length:n},()=>new Float64Array(m));
 // Incremental least squares on Kalman innovations. Per-arc nuisance
 // columns precede shared motion, gravity and observed differential phase.
 const N=10;
 function insert(T,a){
  const M=T.length;
  for(let j=0;j<M-1;j++){
   if(!a[j])continue;
   const row=T[j],r=Math.sqrt(row[j]**2+a[j]**2),cs=row[j]/r,sn=a[j]/r;
   row[j]=r;
   for(let i=j+1;i<M;i++){
    const x=row[i],y=a[i];row[i]=cs*x+sn*y;a[i]=cs*y-sn*x;
   }
  }
 }
 function filter(mode,variance,decay,noise,k,slots=0,exchange=null){
  // Joint fits can give the reciprocal clock link a free offset and drift
  // plus a colored residual. Its phase and the radio share the clock states.
  const extra=exchange?.motion?1:exchange?.separate?2:0,M=10+extra,N=10+slots+(exchange?1:0);
  if(slots){
   variance=variance.concat(Array(slots).fill(0));
   decay=decay.concat(Array(slots).fill(1));
  }
  if(exchange){
   variance=variance.concat(exchange.variance);
   decay=decay.concat(exchange.decay);
  }
  // State 0 = accumulated phase (fs), 1 = mean radial error (mm),
  // 2 = radial difference, 3 = speed difference, 4..9 = flicker increments.
  const A=matrix(N),X=matrix(N,M),T=matrix(M),z=new Float64Array(M),col=new Float64Array(N);
  const b=[0,0,h,v,1,1,1,1,1,1,...Array(N-10).fill(0)],R=[0,k.radial**2/2,k.radial**2*2,k.speed**2*2];
  const aux=[0,0,0,0],cov=[0,0,0,0],factor=[1,1,1,1];
  let offset=0,nis=null;
  function restart(first){
   offset=first;
   for(let i=0;i<N;i++){X[i].fill(0);A[i].fill(0);A[i][i]=variance[i];}
   for(let j=0;j<7+extra;j++)T[j].fill(0);
   for(let j=1;j<4;j++){aux[j]=0;cov[j]=variance[j];factor[j]=1;}
  }
  function predict(){
   for(let i=1;i<N;i++){
    const d=decay[i];
    for(let j=0;j<M;j++)X[i][j]*=d;
    for(let j=0;j<N;j++)A[i][j]*=d*decay[j];
    A[i][i]+=(1-d*d)*variance[i];
   }
   let q=noise.q;
   for(let i=1;i<N;i++){
    let u=0;
    for(let j=2;j<N;j++)u+=A[i][j]*b[j];
    q+=b[i]*(2*A[i][0]+u);A[i][0]=A[0][i]=A[i][0]+u;
    for(let j=0;j<M;j++)X[0][j]+=b[i]*X[i][j];
   }
   A[0][0]+=q;
  }
  function update(idx,value,model,r){
   const s=Math.max(A[idx][idx]+r,1e-24),sd=Math.sqrt(s);
   for(let j=0;j<M;j++)z[j]=((j===M-1?value:model?model[j]:0)-X[idx][j])/sd;
   for(let i=0;i<N;i++)col[i]=A[i][idx]/sd;
   for(let i=0;i<N;i++){
    for(let j=0;j<M;j++)X[i][j]+=col[i]*z[j];
    for(let j=0;j<N;j++)A[i][j]-=col[i]*col[j];
   }
   insert(T,z);
  }
  // Scalar observation of phase plus two radial state terms. The
  // projected observation has already eliminated all receiver coordinates.
  function rangeUpdate(o,model){
   const h=o.mean,d=o.diff;
   for(let i=0;i<N;i++)col[i]=A[i][0]+h*A[i][1]+d*A[i][2];
   const terms=o.terms;
   if(terms)for(const [l,w] of terms)for(let i=0;i<N;i++)col[i]+=w*A[i][l];
   let total=o.r+col[0]+h*col[1]+d*col[2];
   if(terms)for(const [l,w] of terms)total+=w*col[l];
   const sd=Math.sqrt(Math.max(1e-24,total));
   for(let j=0;j<M;j++)z[j]=((j===M-1?o.value:model[j])-X[0][j]-h*X[1][j]-d*X[2][j])/sd;
   if(terms)for(const [l,w] of terms)for(let j=0;j<M;j++)z[j]-=w*X[l][j]/sd;
   for(let i=0;i<N;i++)col[i]/=sd;
   for(let i=0;i<N;i++){
    for(let j=0;j<M;j++)X[i][j]+=col[i]*z[j];
    for(let j=0;j<N;j++)A[i][j]-=col[i]*col[j];
   }
   insert(T,z);
  }
  function step(start,obs,tracking,phase,model,range,afsOnly,aids=null){
   if(start)restart(phase);else predict();
   nis=null;
   if(mode>1){
    let score=0;
    for(let i=1;i<=3;i++){
     const d=decay[i],r=R[i]*factor[i];
     if(!start){aux[i]*=d;cov[i]=cov[i]*d*d+(1-d*d)*variance[i];}
     if(!tracking)continue;
     update(i,obs[i],null,r);
     // Adapt only from auxiliary tracking innovations. Independent of
     // clock measurements and of the unknown gravitational coefficient.
     const diff=obs[i]-aux[i],s=cov[i]+r;
     score+=diff*diff/s;
     aux[i]+=cov[i]/s*diff;
     if(mode===3)factor[i]=Math.max(1,Math.min(2500,(1-k.alpha)*factor[i]+k.alpha*(diff*diff-cov[i])/R[i]));
     cov[i]*=r/s;
    }
    if(tracking)nis=score/3;
   }
   if(aids){
    // A calibrated lock offset persists until the next acquisition.
    // Drop only the old offset's correlations, preserving clock holdover.
    if(aids.relock){
     const {slot,r}=aids.relock;
     X[slot].fill(0);
     for(let i=0;i<N;i++)A[slot][i]=A[i][slot]=0;
     A[slot][slot]=r;
    }
    for(const [idx,value,r] of aids.tracking)update(idx,value,null,r);
    if(aids.time)rangeUpdate(aids.time,aids.time.model);
   }
   // Navigation predicts with nominal relativity and the first transfer
   // as offset. Score before assimilating this epoch's clock measurement.
   function nav(i){const x=X[i];return x[M-1]-x[M-2]-x[M-3]-offset*x[extra];}
   const clock=nav(0)+offset,mean=mode===1?0:nav(1),delta=mode===1?0:nav(2),speed=mode===1?0:nav(3);
   // A restarted channel has its own unknown offset. The first phase-code
   // difference supplies the origin and prior variance. Later differences
   // constrain its error without using the shared geometric signal.
   if(range?.align)for(const {slot,reset,value,r} of range.align){
    if(reset){
     X[slot].fill(0);
     for(let i=0;i<N;i++)A[slot][i]=A[i][slot]=0;
     A[slot][slot]=r;
    }else update(slot,value,null,r);
   }
   if(!afsOnly)update(0,phase,model,noise.r);
   if(range&&range.value!=null)rangeUpdate(range,model);
   const r=T[M-2],ok=T[M-3][M-3]>1e-8&&r[M-2]>1e-7;
   if(exchange?.separation){
    // The last two design columns are velocity and gravity, after whitening
    // and eliminating nuisance terms. Include one independent constraint
    // on the velocity scale per fit, without reinserting it each minute.
    const row=T[M-3],a=row[M-3],b=row[M-2],d=r[M-2],s=exchange.separation;
    const fixed=Math.hypot(b,d),w=s.sigma?1/Math.hypot(1,a*s.sigma):0;
    const z=Math.hypot(d,w*b),valid=a>1e-8&&z>1e-7;
    const sensitivity=valid?-a*b*w*w/z:0;
    return {a,b,d,yv:row[M-1],yg:r[M-1],se:valid?1/z:null,scale:valid?(d*r[M-1]+b*w*w*(row[M-1]-a*s.value))/(z*z):null,
     free_z:ok?d:0,fixed_z:fixed,correlation:fixed&&a>1e-8?b/fixed:null,sensitivity};
   }
   return {clock,mean,delta,speed,scale:ok?r[M-1]/r[M-2]:null,se:ok?1/r[M-2]:null,nis,
     multiplier:Math.sqrt((factor[1]+factor[2]+factor[3])/3)};
  }
  return step;
 }
 // Integrated phase and orbit are scored against hidden simulated states.
 // Project residuals into receiver coordinates with the same orbit noise on
 // both paths, then add the independent AFS ranging variance analytically.
 function project(a,fs,mean,delta,afs){
  const {g,r1,r2}=a.vectors;
  let pos=(afs*a.pdop)**2,time=(afs*a.tdop*1e9/c)**2;
  for(let j=0;j<4;j++){
   const y=g[j]*fs*.001+r1[j]*(mean+delta/2)+r2[j]*(mean-delta/2);
   if(j===3)time+=y*y;else pos+=y*y;
  }
  return [pos,time];
 }
 function run(s,p,gain,key,trace,reps=p.filter.trials){
  const k=validate(p.filter),e=p.effects,n=P.noise(p),m=E.model(e),ts=E.signals(s,e,m);
  const decay=[1,m.decay[0],m.decay[0],m.decay[0],...m.decay.slice(1)];
  const variance=[0,e.orbit**2*(1+e.rho)/2,2*e.orbit**2*(1-e.rho),2*e.speed**2*(1-e.rho),...Array(6).fill(m.qFloor)];
  const steps=variance.map((q,j)=>Math.sqrt(q*(1-decay[j]**2)));
  const draw=P.random((p.seed+Math.imul(key,2654435761))>>>0);
  const states=new Float64Array(N),obs=new Float64Array(4),f=1-e.calibration/100;
  const stats=names.map(()=>({pos:0,time:0,clock:0,radial:0,speed:0,err:0,se:0,z2:0,count:0,pass:0,nulls:0}));
  const frames=s.map(row=>gain(row[6]-383832000)),fixes=frames.filter(Boolean).length;
  let base=0;
  const models=s.map((r,i)=>{
   if(!i||r[1]!==s[i-1][1])base=i;
   const t=(r[6]-s[base][6])/3600,q=ts[i],elapsed=(r[6]-s[0][6])/60;
   const percent=100*elapsed/((s.at(-1)[6]-s[0][6])/60+1);
   const model=[1,t,t*t,f*q.t1,f*q.t2,f*q.l1,f*q.l2,(r[4]-s[base][4])*1e6,(r[3]-s[base][3])*1e6];
   const start=percent>=k.start&&percent<k.start+k.duration;
   const gap=elapsed-k.start*((s.at(-1)[6]-s[0][6])/60+1)/100;
   return {model,first:i===base,tracking:gap<0||gap>=k.outage,burst:start?k.burst:1};
  });
  const receiver=!p.isolation&&p.carrier&&(node?require('./carrier'):Carrier).experiment(p,key,frames,reps,()=>filter(3,variance,decay,n,k),n.r);
  const isolation=p.isolation&&(node?require('./isolation'):Isolation).experiment(p,key,frames,reps,slots=>filter(0,variance,decay,n,k,slots),s);
  const bare={clock:0,mean:0,delta:0,speed:0,scale:null,se:null};
  for(let rep=0;rep<reps;rep++){
   const filters=[1,2,3].map(mode=>filter(mode,variance,decay,n,k));
   for(let i=0;i<s.length;i++){
    const {first,model,tracking,burst}=models[i],a=frames[i],q=ts[i];
    for(let j=1;j<N;j++){
     if(!i)states[j]=draw()*Math.sqrt(variance[j]);
     else if(first){
      const d=decay[j]**((s[i][6]-s[i-1][6])/60);
      states[j]=states[j]*d+draw()*Math.sqrt((1-d*d)*variance[j]);
     }else states[j]=states[j]*decay[j]+draw()*steps[j];
    }
    if(first)states[0]=0;
    else{
     states[0]+=h*states[2]+v*states[3]+Math.sqrt(n.q)*draw();
     for(let j=4;j<N;j++)states[0]+=states[j];
    }
    obs[1]=states[1]+draw()*burst*k.radial/Math.SQRT2;
    obs[2]=states[2]+draw()*burst*k.radial*Math.SQRT2;
    obs[3]=states[3]+draw()*burst*k.speed*Math.SQRT2;
    const clock=states[0]+f*(q.thermal+q.link);
    const phase=clock+k.scale*model[8]+model[7]+n.link*draw();
    const nav=clock+n.link*draw()+(k.scale-1)*model[8];
    const record=trace&&!rep?trace[i]:null;
    if(record)Object.assign(record,{kf_tracking:tracking,kf_transfer_fs:phase,kf_mean_obs_mm:tracking?obs[1]:null,kf_diff_obs_mm:tracking?obs[2]:null,kf_diff_obs_um_s:tracking?obs[3]:null,
     kf_truth_mean_mm:states[1],kf_truth_diff_mm:states[2],kf_truth_speed_um_s:states[3],kf_reference_fs:nav});
    for(let j=0;j<4;j++){
     const x=j?filters[j-1](first,obs,tracking,phase,model):bare;
     if(j===3&&isolation)isolation.step(rep,i,first,model,clock+model[7]+k.scale*model[8],states,record);
     if(j===3&&receiver)receiver.step(rep,i,first,obs,tracking,phase,model,nav+model[7]+model[8],states,x,record);
     const r=stats[j],mean=states[1]-x.mean,delta=states[2]-x.delta,res=nav-x.clock;
     const [pos,time]=a?project(a,res,mean,delta,p.afs):[null,null];
     if(a){r.pos+=pos;r.time+=time;}
     r.clock+=res*res;r.radial+=mean**2+delta**2/4;r.speed+=(states[3]-x.speed)**2;
     if(record){
      const prefix=['cal','clock','fixed','adaptive'][j];
      record['kf_'+prefix+'_mm']=a?Math.sqrt(pos):null;
      record['kf_'+prefix+'_ps']=a?Math.sqrt(time):null;
      if(j===2)record.kf_fixed_radial_mm=Math.hypot(mean,delta/2);
      if(j===3)record.kf_adaptive_radial_mm=Math.hypot(mean,delta/2);
      if(j===3)Object.assign(record,{kf_scale:x.scale,kf_sigma:x.se,kf_nis:x.nis,kf_next_noise_factor:x.multiplier,
       kf_mean_mm:x.mean,kf_diff_mm:x.delta,kf_speed_um_s:x.speed,kf_clock_fs:x.clock,kf_residual_fs:res});
     }
     if(i===s.length-1&&x.se!==null){
      const diff=x.scale-k.scale;
      r.err+=diff*diff;r.z2+=(diff/x.se)**2;r.se+=x.se;r.count++;
      if(x.scale>=p.threshold*x.se)r.pass++;
      if(diff>=p.threshold*x.se)r.nulls++;
     }
    }
   }
  }
  const rows=stats.map((r,i)=>({name:names[i],clock_fs:Math.sqrt(r.clock/(s.length*reps)),radial_mm:Math.sqrt(r.radial/(s.length*reps)),
   speed_um_s:Math.sqrt(r.speed/(s.length*reps)),position_mm:fixes?Math.sqrt(r.pos/(fixes*reps)):null,timing_ps:fixes?Math.sqrt(r.time/(fixes*reps)):null,
   scale_rmse:r.count?Math.sqrt(r.err/r.count):null,mean_sigma:r.count?r.se/r.count:null,normalized_rmse:r.count?Math.sqrt(r.z2/r.count):null,
   resolved:r.count,hits:r.count?r.pass:null,null_hits:r.count?r.nulls:null}));
  return {rows,fixes,epochs:s.length,reps,...(receiver?{carrier:receiver.finish()}:{}),...(isolation?{isolation:isolation.finish()}:{}),exposed:frames.filter(a=>a?.affected).length,method};
 }
 const method='Causal one-minute simulation. Baseline uses nominal gravity and motion and the configured calibration. Navigation predicts residual phase before the next transfer update, after current tracking. Science fits gravity and motion freely with local quadratic drift and active harmonic nuisance terms. Innovation adaptation uses only past tracking data. One synthetic orbit per transmitter is represented by radial errors and differential speed. No live telemetry.';
 return {defaults,ranges,validate,run,method,project,filter};
})();
if(typeof module==='object')module.exports=JointFilter;
