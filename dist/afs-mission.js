'use strict';
const AFSMission=(()=>{
 const node=typeof module==='object',L=node?require('./lunar'):Lunar,G=node?require('./gravity'):Gravity;
 const Ref=node?require('./afs-reference'):AFSReference;
 const terrain=()=>node?require('./afs-terrain'):AFSTerrain;
 const {C,R,W}=L,mu=G.models.moon.gm,rad=Math.PI/180,ns=C/1e9,day=86400;
 const defaults={revision:'lunar-mission-1',utc:Date.UTC(2026,0,1),hours:72,step:120,
  lat:17,lon:59,height:0,mask:5,count:24,planes:4,alt:4800,ecc:.15,inc:75,phase:0,unhealthy:0,
  harmonics:true,tides:true,gravity:true,motion:true,path:true,
  role:'transmitter',prn:1,clock:'gpsdo',loss:3,outage:36,repeat:0,rate:.12,aging:.035,jitter:1.3,recovery:300,
  timeLimit:100,positionLimit:10,record:null};
 const bounds={utc:[Date.UTC(1900,0),Date.UTC(2100,0),1],hours:[1/3600,1440],step:[1,900,1],lat:[-90,90],lon:[-180,180],height:[0,100],mask:[0,90],
  count:[1,36,1],planes:[1,12,1],alt:[400,12000],ecc:[0,.7],inc:[0,180],phase:[0,360],unhealthy:[0,36,1],
  prn:[1,36,1],loss:[0,1440],outage:[0,1440],repeat:[0,1440],rate:[-1000,1000],aging:[-100,100],jitter:[0,10000],recovery:[1,86400],
  timeLimit:[1e-6,1e10],positionLimit:[1e-6,1e10]};
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 function validate(p){
  check(p?.revision===defaults.revision&&Object.keys(p).every(k=>Object.hasOwn(defaults,k)||['fieldModel','orbitSource','samples','spiceCache','fleet','surface'].includes(k)),'Unknown mission format.');
  for(const [key,[a,b,int]] of Object.entries(bounds)){
   const x=p[key];check(Number.isFinite(x)&&x>=a&&x<=b&&(!int||Number.isInteger(x)),'Check '+key+' ('+a+' to '+b+').');
  }
  check(['transmitter','receiver','shared'].includes(p.role)&&['gpsdo','gps-rb','rubidium','cesium','custom'].includes(p.clock)&&
    ['harmonics','tides','gravity','motion','path'].every(k=>typeof p[k]==='boolean'),'Invalid clock or correction settings.');
  check(p.planes<=p.count&&p.prn<=p.count&&p.unhealthy<=p.count,'Check orbital planes, tracked ID and unhealthy ID against the satellite count.');
  check((R+p.alt)*(1-p.ecc)>R+200,'Increase altitude or reduce eccentricity to keep initial perilune above 200 km.');
  check(Math.ceil(p.hours*3600/p.step)<=12000,'Use a larger output interval (maximum 12,000 intervals).');
  if(p.fleet!==undefined&&p.orbitSource!=='spice-fleet')throw Error('Unexpected mission selection.');
  if(p.record!==null){
   const r=p.record;
   check(r&&typeof r.label==='string'&&/^[A-Za-z0-9 ._/-]{1,90}$/.test(r.label)&&['csv','receiver','demo','bench'].includes(r.source)&&
    Number.isFinite(r.dt)&&r.dt>0&&Number.isInteger(r.n)&&r.n>=128&&r.n<=1500000&&
    Array.isArray(r.trace)&&r.trace.length>=2&&r.trace.length<=104&&r.trace.every((pair,i)=>Array.isArray(pair)&&pair.length===2&&
    Number.isInteger(pair[0])&&pair[0]>=0&&pair[0]<r.n&&(!i||pair[0]>r.trace[i-1][0])&&Number.isFinite(pair[1])&&Math.abs(pair[1])<1e14)&&
    r.trace[0][0]===0&&r.trace.at(-1)[0]===r.n-1&&Number.isInteger(r.start)&&Number.isInteger(r.end)&&r.start>=0&&r.start<r.end&&r.end<=r.n&&
    (r.relock===null||Number.isInteger(r.relock)&&r.relock>r.end&&r.relock<r.n),'Invalid clock record.');
   check(p.hours*3600<=(r.n-1)*r.dt+1e-6,'Shorten the mission to match the measured record. Extrapolation is disabled.');
  }else{
   check(!p.repeat||p.repeat>p.outage&&p.repeat>=.25,'Repeated holds must be at least 15 minutes apart with recovery between them.');
  }
  Ref.validate(p);
  if(p.surface!==undefined)terrain().model(p.surface).validate(p);
  check(JSON.stringify({...p,samples:null}).length<8500&&JSON.stringify(p).length<44000,'Oversized mission settings.');
  return p;
 }
 // Symmetric matrices use xx, yy, zz, xy, xz, yz. Rotate lunar harmonics and tidal tensors into the inertial frame.
 const [c20,,c21,s21,c22,s22]=G.models.moon.coeff;
 const z=Math.sqrt(5)*c20/2,f=Math.sqrt(15)/2;
 const B=[-z+f*c22,-z-f*c22,2*z,f*s22,f*c21,f*s21];
 function field(p){
  const memo=new Map();
  function tides(i){
   if(memo.has(i))return memo.get(i);
   const q=i*900*W,c=Math.cos(q),s=Math.sin(q),a=[0,0,0,0,0,0];
   for(const body of L.environment(p.utc+i*900000)){
    const [u,v,w]=body.unit,x=c*u-s*v,y=s*u+c*v,k=-body.k/1e6;
    a[0]+=k*(3*x*x-1);a[1]+=k*(3*y*y-1);a[2]+=k*(3*w*w-1);
    a[3]+=3*k*x*y;a[4]+=3*k*x*w;a[5]+=3*k*y*w;
    if(p.orbitSource==='spice-fleet')a.push(x*body.d,y*body.d,w*body.d);
   }
   memo.set(i,a);return a;
  }
  return t=>{
   const c=Math.cos(t*W),s=Math.sin(t*W),[a,b,d,e,g,h]=B;
   const q=p.harmonics?[a*c*c+b*s*s-2*e*c*s,a*s*s+b*c*c+2*e*c*s,d,(a-b)*c*s+e*(c*c-s*s),g*c-h*s,g*s+h*c]:[0,0,0,0,0,0];
   let T=[0,0,0,0,0,0];
   if(p.tides){
    const i=Math.floor(t/900),l=t/900-i,r=tides(i+1);T=tides(i).map((v,j)=>v+(r[j]-v)*l);
   }
   return {q,T,c,s};
  };
 }
 function ground(p,high=Ref.gravity(p)){
  const a=L.site({...p,degree:64});
  const phi=high?-high.mu*1e6/a.radius+high.replay(a.u.map(x=>x*a.radius),{c:1,s:0},[0,0,0,0,0,0]):
   p.harmonics?a.phi:-mu*1e6/a.radius;
  return F=>{
   const {s,c,T}=F,rot=([x,y,z])=>[x*c-y*s,x*s+y*c,z];
   const u=rot(a.u),east=rot(a.east),north=rot(a.north),pos=u.map(x=>a.radius*x),[x,y,z]=pos;
   const tidal=-5e5*(T[0]*x*x+T[1]*y*y+T[2]*z*z+2*(T[3]*x*y+T[4]*x*z+T[5]*y*z));
   return {...F,high,u,east,north,pos,v:a.v,phi:phi+tidal,tidal};
  };
 }
 // Integrate inertial position [km], velocity [km/s], gravitational and kinetic proper-time offsets [ns].
 function derivative(y,F,out,flight=false){
  const [x,b,z,u,v,w]=y,Q=F.q,T=F.T;
  const d=x*x+b*b+z*z,r=Math.sqrt(d);
  if(r<R+1)throw Error('An orbit intersected the lunar surface. Increase perilune or shorten the mission.');
  const X=Q[0]*x+Q[3]*b+Q[4]*z,Y=Q[3]*x+Q[1]*b+Q[5]*z,Z=Q[4]*x+Q[5]*b+Q[2]*z;
  let tx=T[0]*x+T[3]*b+T[4]*z,ty=T[3]*x+T[1]*b+T[5]*z,tz=T[4]*x+T[5]*b+T[2]*z;
  let tidal=.5*(tx*x+ty*b+tz*z);
  // At distant orbits evaluate the third-body differential force and potential
  // relative to the Moon, removing the common field and its linear term.
  if(flight&&T.length===12){
   tx=ty=tz=tidal=0;
   for(let i=6;i<=9;i+=3){
    const a=T[i],h=T[i+1],c=T[i+2],D=Math.hypot(a,h,c),A=Math.hypot(a-x,h-b,c-z);
    const m=i===6?398600.435507:132712440041.28,ma=m/A**3,md=m/D**3;
    tx+=ma*(a-x)-md*a;ty+=ma*(h-b)-md*h;tz+=ma*(c-z)-md*c;
    const dot=a*x+h*b+c*z;
    tidal+=m*((2*dot-d)/(D*A*(D+A))-dot/D**3);
   }
  }
  const gm=F.high?.mu??mu,k=gm/(d*r),j=F.high?0:k*R*R/d,quad=j*(X*x+Y*b+Z*z),a=-k-5*quad/d;
  out[0]=u;out[1]=v;out[2]=w;
  out[3]=a*x+2*j*X+tx;out[4]=a*b+2*j*Y+ty;out[5]=a*z+2*j*Z+tz;
  const potential=-1e6*(gm/r+quad+tidal)+
   (F.high?(flight?F.high.replay:F.high.synthetic)(y,F,out):0);
  out[6]=(potential-F.phi)*1e9/C**2;
  out[7]=(F.v**2-1e6*(u*u+v*v+w*w))*5e8/C**2;
  return potential;
 }
 function initial(p,j){
  const plane=j%p.planes,node=2*Math.PI*plane/p.planes,inc=p.inc*rad;
  const a=R+p.alt,e=p.ecc,n=Math.sqrt((Ref.model(p)?.gm??mu)/a**3),slots=Math.ceil((p.count-plane)/p.planes);
  const m=2*Math.PI*(Math.floor(j/p.planes)/slots+plane/p.count)+p.phase*rad;
  let E=m;
  for(let k=0;k<12;k++)E-=(E-e*Math.sin(E)-m)/(1-e*Math.cos(E));
  const X=[Math.cos(node),Math.sin(node),0],Y=[-Math.sin(node)*Math.cos(inc),Math.cos(node)*Math.cos(inc),Math.sin(inc)];
  const arg=plane*2.39996323,ca=Math.cos(arg),sa=Math.sin(arg);
  const P=X.map((v,i)=>v*ca+Y[i]*sa),Q=X.map((v,i)=>Y[i]*ca-v*sa);
  const s=Math.sin(E),c=Math.cos(E),b=Math.sqrt(1-e*e),rate=n/(1-e*c);
  return [...P.map((v,i)=>a*(v*(c-e)+Q[i]*b*s)),...P.map((v,i)=>a*rate*(-v*s+Q[i]*b*c)),0,0];
 }
 function propagate(p,precision=1,spice){
  if(p.orbitSource?.startsWith('spice-')&&!spice)throw Error('Retrieve SPICE states before running this mission.');
  const fieldAt=field(p),station=ground(p),env=t=>station(fieldAt(t));
  const states=Array.from({length:p.count},(_,j)=>initial(p,j));
  const [k1,k2,k3,k4,tmp]=Array.from({length:5},()=>new Float64Array(8));
  const maxStep=Math.min(90,2*Math.PI*Math.sqrt(((R+p.alt)*(1-p.ecc))**3/mu)/300)*precision;
  const follow=spice?(node?require('./afs-spice'):AFSSpice).integrate(spice,env,derivative):null;
  const flight=p.orbitSource==='grail'?Ref.replay(p,env,derivative,states):null;
  let t=0,F=env(0);
  function advance(to){
   const parts=Math.ceil((to-t)/maxStep),dt=(to-t)/parts;
   for(let j=0;j<parts;j++){
    const mid=env(t+dt/2),last=env(t+dt);
    for(let index=flight?2:0;index<states.length;index++){
     const y=states[index];
     derivative(y,F,k1);
     for(let i=0;i<8;i++)tmp[i]=y[i]+dt*k1[i]/2;
     derivative(tmp,mid,k2);
     for(let i=0;i<8;i++)tmp[i]=y[i]+dt*k2[i]/2;
     derivative(tmp,mid,k3);
     for(let i=0;i<8;i++)tmp[i]=y[i]+dt*k3[i];
     derivative(tmp,last,k4);
     for(let i=0;i<8;i++)y[i]+=dt*(k1[i]+2*k2[i]+2*k3[i]+k4[i])/6;
    }
    F=last;t+=dt;
   }
   t=to;
   if(flight)flight(to,F);
   if(follow){follow(to,F);F.keys=spice.keys;}
   return F;
  }
  return {states,advance};
 }
 function clock(p,t){
  if(p.record){
   const r=p.record,i=t/r.dt,z=r.trace;
   let k=1;
   while(k<z.length-1&&z[k][0]<i)k++;
   const [a,x]=z[k-1],[b,y]=z[k],f=Math.max(0,Math.min(1,(i-a)/(b-a)));
   return {clock_input_ns:x+(y-x)*f,phase:!r.start?'record':i+1e-8<r.start?'locked':i+1e-8<r.end?'holdover':r.relock!=null&&i+1e-8>=r.relock?'relocked':'recovery'};
  }
  const elapsed=t-3600*p.loss,period=p.repeat*3600,hold=p.outage*3600;
  if(!hold||elapsed<0)return {phase:'locked',clock_input_ns:0};
  const cycles=period?Math.floor((elapsed+1e-8)/period):0,age=Math.max(0,elapsed-cycles*period),span=Math.min(age,hold);
  const drift=u=>p.rate*u+.5*p.aging*u*u/day;
  // Preserve residual offset when another outage starts before full recovery.
  const gap=period-hold,a=cycles?Math.exp(-gap/p.recovery):0;
  const carried=cycles?drift(hold)*a*Math.expm1(-cycles*gap/p.recovery)/Math.expm1(-gap/p.recovery):0;
  const factor=Math.exp(-Math.max(0,age-hold)/p.recovery);
  let seed=Math.round(t*1000)^0x369dc01;
  const random=()=>{seed=Math.imul(seed^(seed>>>16),0x45d9f3b);return ((seed>>>0)+.5)/4294967296;};
  const noise=Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random())*p.jitter;
  return {phase:age+1e-8<hold?'holdover':'recovery',clock_input_ns:(carried+drift(span)+noise)*factor};
 }
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 function link(p,F,y,id,bias,flight=!!F.grail&&id<=2){
  const k=new Float64Array(8),phi=derivative(y,F,k,flight);
  const d=[0,0,0];
  let light=0,range;
  for(let j=0;j<3;j++){
   for(let i=0;i<3;i++)d[i]=y[i]-y[i+3]*light+.5*k[i+3]*light*light-F.pos[i];
   range=Math.sqrt(dot(d,d));light=range*1000/C;
  }
  const u=d.map(x=>x/range),e=dot(u,F.east),n=dot(u,F.north),up=dot(u,F.u);
  const el=Math.asin(Math.max(-1,Math.min(1,up)))/rad,az=(Math.atan2(e,n)/rad+360)%360;
  const open=el>=p.mask&&p.unhealthy!==id;
  const horizon_deg=F.skyline&&el>=0?F.skyline(az):null;
  const used=open&&(horizon_deg==null||el>horizon_deg);
  const v=[0,1,2].map(i=>(y[i+3]-light*k[i+3])*1000),radial=dot(u,v);
  const rr=(radial-(F.enu?dot(F.enu,[e,n,up]):F.v*e))/(1+radial/C);
  const radius=Math.sqrt(dot(y,y));
  const sum=Math.hypot(...F.pos)+Math.hypot(...d.map((x,i)=>x+F.pos[i]));
  const path=el>=0?2*(F.high?.mu??mu)*1e18/C**3*Math.log((sum+range)/(sum-range)):null;
  const grav=y[6]+(F.grav||0)-light*k[6],motion=y[7]+(F.kinetic||0)-light*k[7];
  const residual=(p.path?0:path||0)-(p.gravity?0:grav)-(p.motion?0:motion);
  const raw=(path||0)-grav-motion;
  const fault=p.role==='receiver'?bias:p.role==='shared'||id===p.prn?-bias:0;
  const noise=F.rangeNoise?.(id)??0;
  return {id,used,open,horizon_deg,blocked:open&&!used,az,el,h:[-e,-n,-up,1],bias_m:ns*(residual+fault)+noise,rr_m_s:0,clean_m:ns*fault+noise,raw_m:ns*(raw+fault)+noise,
   altitude_km:radius-R,range_km:range,range_rate_m_s:rr,doppler_hz:-L.FC*rr/C,gravity_m_s2:1000*Math.hypot(k[3],k[4],k[5]),
   potential_J_kg:phi,gravity_ns:grav,motion_ns:motion,shapiro_ns:path,relativity_ns:el>=0?raw:null,
   gravity_rate_ns_day:k[6]*day,motion_rate_ns_day:k[7]*day,relativity_residual_ns:el>=0?residual:null};
 }
 const skyKeys=['az','el','altitude_km','range_km','range_rate_m_s','doppler_hz','gravity_m_s2','gravity_ns','motion_ns','shapiro_ns','bias_m','horizon_deg','blocked','used'];
 function schedule(p){
  const end=p.hours*3600,list=new Set([0,end]);
  const put=t=>{if(t>=0&&t<end)list.add(t);};
  for(let t=p.step;t<end;t+=p.step)put(t);
  if(p.record){
   for(const [k] of p.record.trace)put(k*p.record.dt);
   for(const k of [p.record.start,p.record.end,p.record.relock])if(k!=null)put(k*p.record.dt);
  }else if(p.outage){
   for(let h=p.loss;h<p.hours;h+=p.repeat||p.hours+1){
    put(h*3600);put((h+p.outage)*3600);
    put((h+p.outage)*3600+p.recovery);
   }
  }
  if(p.orbitSource?.startsWith('spice-'))for(let t=86400;t<end;t+=86400)put(t);
  if(p.surface)for(const r of p.surface.sites)if(r.rover)put(terrain().distance(r)*3600/r.speed);
  if(p.samples)for(const [ms] of p.samples)put((ms-p.utc)/1000);
  const ts=[...list].sort((a,b)=>a-b).filter((x,i,s)=>!i||x-s[i-1]>1e-6);
  ts[ts.length-1]=end;
  check(ts.length<=15001,'Too many epochs. Increase the interval or space outages farther apart.');
  return ts;
 }
 function solveEpoch(p,t,F,states,sky,j){
  const input=clock(p,t),links=states.map((s,i)=>F.spice&&i<(p.orbitSource==='spice-fleet'?F.spice.length:1)?link(p,F,F.spice[i],i+1,input.clock_input_ns,true):link(p,F,s,i+1,input.clock_input_ns));
  if(sky)for(let i=0;i<links.length;i++)for(let k=0;k<skyKeys.length;k++)
   sky[(j*p.count+i)*skyKeys.length+k]=links[i][skyKeys[k]]??NaN;
  const used=links.filter(l=>l.used),primary=links[p.prn-1];
  let fit=L.solve(used);
  if(!Number.isFinite(fit?.pdop)||fit.pdop>1000)fit=null;
  const ref=sky&&fit?L.solve(used.map(l=>({...l,bias_m:l.clean_m}))):null;
  const raw=sky&&fit?L.solve(used.map(l=>({...l,bias_m:l.raw_m}))):null;
  const row={time_s:t,...input,visible:used.length,tracked:primary.used,
   tide_site_J_kg:F.tidal,site_potential_J_kg:F.phi,
   pdop:fit?.pdop??null,tdop:fit?.tdop??null,position_m:fit?.position_m??null,time_error_ns:fit?.clock_ns??null,
   east_m:fit?.east_m??null,north_m:fit?.north_m??null,up_m:fit?.up_m??null,
   no_corrections_ns:raw?.clock_ns??null,no_corrections_m:fit?.uncorrected_m??null,all_corrections_m:ref?.position_m??null,all_corrections_ns:ref?.clock_ns??null,
   clock_exceeded:fit?Math.abs(fit.clock_ns)>p.timeLimit:null,position_exceeded:fit?fit.position_m>p.positionLimit:null,
   elevation_deg:primary.el,azimuth_deg:primary.az};
  for(const key of ['altitude_km','range_km','range_rate_m_s','doppler_hz','gravity_m_s2','potential_J_kg','gravity_ns','motion_ns','shapiro_ns','relativity_ns','gravity_rate_ns_day','motion_rate_ns_day','relativity_residual_ns'])row[key]=primary[key];
  if(F.skyline){
   const open=links.filter(l=>l.open),base=open.length===used.length?fit:L.solve(open);
   const valid=Number.isFinite(base?.pdop)&&base.pdop<=1000;
   Object.assign(row,F.location,{horizon_deg:primary.horizon_deg,blocked:open.length-used.length,
    open_links:open.length,open_position_m:valid?base.position_m:null,open_time_ns:valid?base.clock_ns:null});
   if(!sky)return row;
  }
  if(p.orbitSource==='spice-fleet')compareFleet(p,F,states,input,links,row);
  else if(F.spice)compareSpice(p,F,states,input,links,row);
  if(F.grail)Ref.compare(F,states,links,fit,row);
  return row;
 }
 function summary(rows){
  const total=rows.at(-1).time_s;
  let covered=0,gap=0,longest=0,valid=0,outage=0,tracked=0,peak=0,clock=0,failed=0;
  const keys=['position_m','time_error_ns','no_corrections_m','no_corrections_ns','all_corrections_m','all_corrections_ns'];
  const sums=keys.map(()=>0);
  for(let i=0;i<rows.length;i++){
   const a=rows[i],dt=(rows[i+1]?.time_s??total)-a.time_s;
   if(a.phase==='holdover')outage+=dt;
   if(a.tracked)tracked+=dt;
   if(a.position_m===null){gap+=dt;longest=Math.max(longest,gap);continue;}
   valid++;covered+=dt;gap=0;
   if(a.clock_exceeded||a.position_exceeded)failed+=dt;
   peak=Math.max(peak,a.position_m);clock=Math.max(clock,Math.abs(a.time_error_ns));
   keys.forEach((k,i)=>sums[i]+=a[k]**2*dt);
  }
  return {samples:rows.length,fixes:valid,coverage_pct:100*covered/total,tracked_pct:100*tracked/total,
   holdover_s:outage,longest_gap_s:longest,outside_s:failed,within_pct:100*(covered-failed)/total,
   peak_position_m:valid?peak:null,peak_time_ns:valid?clock:null,
   ...Object.fromEntries(keys.map((k,i)=>['rms_'+k,covered?Math.sqrt(sums[i]/covered):null]))};
 }
 function spiceReport(data,rows){
  const result={...data.meta,statistics:[],periods:[]};
  const joint=data.meta.joint;
  if(joint){
   let matched=0,fullPos=0,fullTime=0,archivePos=0,archiveTime=0;
   result.overlap_s=0;result.overlap_fix_s=0;result.max_archived_links=0;
   for(let i=0;i<rows.length;i++){
    const r=rows[i],dt=(rows[i+1]?.time_s??r.time_s)-r.time_s;
    if(r.position_m!=null&&r.archived_position_m!=null){
     matched+=dt;fullPos+=dt*r.position_m**2;fullTime+=dt*r.time_error_ns**2;
     archivePos+=dt*r.archived_position_m**2;archiveTime+=dt*r.archived_time_ns**2;
    }
    result.max_archived_links=Math.max(result.max_archived_links,r.archived_links);
    if(r.archived_links>=2){result.overlap_s+=dt;if(r.position_m!=null)result.overlap_fix_s+=dt;}
   }
   const rms=x=>matched>0?Math.sqrt(x/matched):null;
   result.matched={duration_s:matched,combined_m:rms(fullPos),combined_ns:rms(fullTime),archived_m:rms(archivePos),archived_ns:rms(archiveTime)};
  }
  for(const key of [...(joint?['combined','archived']:[]),...data.keys,'synthetic']){
   const record=(a,b)=>{
    let fixes=0,active=0,time=0,pos=0,peak=0,good=0,visible=0;
    for(let i=a;i<b;i++){
     const r=rows[i],dt=rows[i+1].time_s-r.time_s;
     if(r[key+'_used'])visible+=dt;
     if(r[key+'_position_m']==null)continue;
     const v=r[key+'_position_m'],t=r[key+'_time_ns'];
     fixes+=dt;pos+=v*v*dt;time+=t*t*dt;peak=Math.max(peak,v);
     if(r[key+'_used'])active+=dt;
     if(r[key+'_within'])good+=dt;
    }
    const duration=rows[b].time_s-rows[a].time_s;
    return {mission:key,start_s:rows[a].time_s,end_s:rows[b].time_s,coverage_pct:fixes/duration*100,visible_pct:visible/duration*100,
     active_fix_s:active,rms_time_ns:fixes?Math.sqrt(time/fixes):null,rms_position_m:fixes?Math.sqrt(pos/fixes):null,
     peak_position_m:fixes?peak:null,within_pct:good/duration*100};
   };
   result.statistics.push(record(0,rows.length-1));
   let start=0;
   for(let i=1;i<rows.length;i++)if(i===rows.length-1||Math.abs(rows[i].time_s-rows[start].time_s-86400)<1e-5){
    result.periods.push(record(start,i));start=i;
   }
  }
  return result;
 }
 function compareFleet(p,F,states,input,links,row){
  const n=F.keys.length;
  row.archived_links=links.slice(0,n).filter(l=>l.used).length;
  row.combined_used=Number(row.archived_links>0);
  row.combined_position_m=row.position_m;row.combined_time_ns=row.time_error_ns;
  row.combined_within=row.position_m!=null&&!row.position_exceeded&&!row.clock_exceeded;
  const archived=L.solve(links.slice(0,n).filter(l=>l.used));
  const fix=Number.isFinite(archived?.pdop)&&archived.pdop<=1000;
  row.archived_used=row.combined_used;
  row.archived_position_m=fix?archived.position_m:null;row.archived_time_ns=fix?archived.clock_ns:null;
  row.archived_within=fix&&Math.abs(archived.clock_ns)<=p.timeLimit&&archived.position_m<=p.positionLimit;
  // Keep the same slot count and clock assignment across the counterfactuals.
  const simulated=links.map((l,i)=>i<n?link(p,F,states[i],i+1,input.clock_input_ns,false):l);
  for(let i=0;i<=n;i++){
   const key=F.keys[i]||'synthetic',single=simulated.slice();
   if(i<n)single[i]=links[i];
   const fit=L.solve(single.filter(l=>l.used)),valid=Number.isFinite(fit?.pdop)&&fit.pdop<=1000;
   const l=i<n?links[i]:simulated[0];
   row[key+'_used']=+l.used;row[key+'_altitude_km']=l.altitude_km;
   row[key+'_position_m']=valid?fit.position_m:null;row[key+'_time_ns']=valid?fit.clock_ns:null;
   row[key+'_within']=valid&&Math.abs(fit.clock_ns)<=p.timeLimit&&fit.position_m<=p.positionLimit;
   if(i<n){
    row[key+'_elevation_deg']=l.el;row[key+'_doppler_hz']=l.doppler_hz;row[key+'_range_km']=l.range_km;
    row[key+'_relativity_ns']=l.relativity_ns;
   }
  }
 }
 function compareSpice(p,F,states,input,links,row){
  const other=links.slice(1).filter(l=>l.used);
  for(let j=0;j<=F.spice.length;j++){
   const synthetic=j===F.spice.length,key=synthetic?'synthetic':F.keys[j];
   const l=synthetic?link(p,F,states[0],1,input.clock_input_ns,false):j?link(p,F,F.spice[j],1,input.clock_input_ns,true):links[0];
   const fit=L.solve(l.used?[l,...other]:other);
   const fix=Number.isFinite(fit?.pdop)&&fit.pdop<=1000;
   row[key+'_used']=Number(l.used);row[key+'_altitude_km']=l.altitude_km;
   row[key+'_position_m']=fix?fit.position_m:null;row[key+'_time_ns']=fix?fit.clock_ns:null;
   row[key+'_within']=fix?fit.position_m<=p.positionLimit&&Math.abs(fit.clock_ns)<=p.timeLimit:null;
  }
 }
 function run(p,progress=()=>{},precision=1,spice){
  validate(p);
  const ts=schedule(p),prop=propagate(p,precision,spice),rows=[],sky=new Float32Array(ts.length*p.count*skyKeys.length);
  const T=p.surface&&terrain().model(p.surface);
  const planner=p.surface?.plan&&(node?require('./afs-routes'):AFSRoutes).model(T);
  const routes=planner&&planner.plan(p,T,ts,propagate(p,precision,spice),{ground,solve:solveEpoch},progress);
  const stations=p.surface?.sites.map((r,i)=>T.prepare(p,routes?.[i]?{...r,track:routes[i].path}:r,ground));
  const direct=routes?.map((v,i)=>v&&T.prepare(p,p.surface.sites[i],ground));
  for(let i=0;i<ts.length;i++){
   if(i%100===0)progress(routes?.length ? .45+.55*i/ts.length : i/ts.length);
   const t=ts[i],F=prop.advance(t);
   if(!stations){rows.push(solveEpoch(p,t,F,prop.states,sky,i));continue;}
   const group=stations.map((at,j)=>solveEpoch(p,t,at(F,t),prop.states,j===p.surface.focus?sky:null,i));
   const row=group[p.surface.focus];
   group.forEach((item,j)=>{
    T.collect(row,item,j);
    if(direct?.[j]){
     const alt=solveEpoch(p,t,direct[j](F,t),prop.states,null,i);
     for(const key of ['time_error_ns','position_m','visible','blocked','terrain_m'])row['rx'+j+'_direct_'+key]=alt[key];
    }
   });
   rows.push(row);
  }
  const comparisons=Ref.reports(p,rows);
  if(spice)comparisons.spice=spiceReport(spice,rows);
  if(spice?.meta.joint)comparisons.spice.station={name:'Moonbase',lat:p.lat,lon:p.lon,height_km:p.height,mask_deg:p.mask,simulated_relays:p.count-p.fleet.length};
  if(stations){
   comparisons.surface=T.report(p,rows);
   if(routes)comparisons.surface.routes=planner.finish(routes,rows);
   const site=rows[0],id=p.surface.focus;
   Object.assign(comparisons.spice.station,{name:comparisons.surface.receivers[id].region,receiver:id+1,
    lat:site.latitude_deg,lon:site.longitude_deg,height_km:(site.terrain_m+p.surface.sites[id].mast)/1000,
    epoch:'start',datum_km:comparisons.surface.datum_km});
  }
  return {rows,sky,summary:{...summary(rows),...comparisons,...(p.orbitSource==='grail'||Ref.model(p)?{sourceFiles:Ref.sources()}:{})}};
 }
 return {defaults,bounds,validate,initial,field,ground,derivative,propagate,clock,link,skyKeys,schedule,run,summary};
})();
if(typeof module==='object')module.exports=AFSMission;
