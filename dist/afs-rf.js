'use strict';
const AFSRF=(()=>{
 const node=typeof module==='object',L=node?require('./lunar'):Lunar,A=node?require('./afs-codec'):AFSCodec,G=node?require('./gravity'):Gravity;
 const C=L.C,F=L.FC,fs=20460000,N=40920,tau=2*Math.PI,mu=G.models.moon.gm*1e9;
 const dot=(x,y)=>x.reduce((a,v,i)=>a+v*y[i],0),sub=(x,y)=>x.map((v,i)=>v-y[i]),scale=(x,a)=>x.map(v=>v*a),norm=x=>Math.hypot(...x);
 const log=x=>10*Math.log10(Math.max(x,1e-24));
 const defaults={version:'rf-1',full:false,pair:false,all:false,lat:17,lon:59,height:0,orbit:100,frame:48,degree:64,perturb:true,mask:5,count:7,
   age:3600,gravity:true,motion:true,path:true,orbitFix:true,delayFix:true,tx:2,bias:20,group:3,week:1,itow:28,toi:69,
   eirp:10,gain:3,loss:2,temp:290,nf:2,band:15.944,adc:8,echo:-60,echoNs:250,phase:55,lo:3,jitter:1,
   seed:731,unhealthy:0,burst:0,minutes:12};
 const limits={lat:[-90,90],lon:[-180,180],height:[0,100],orbit:[40,5000],frame:[0,96,1],degree:[2,64,1],mask:[0,90],count:[1,8,1],
   age:[0,2592000,1],tx:[-10000,10000],bias:[-10000,10000],group:[0,1000],week:[0,8191,1],itow:[0,503,1],toi:[0,99,1],
   eirp:[-60,60],gain:[-10,30],loss:[0,80],temp:[20,1500],nf:[0,18],band:[1,15.944],adc:[2,16,1],echo:[-80,0],echoNs:[0,3000],phase:[-180,180],
   lo:[-240,240],jitter:[0,90],seed:[1,999999,1],unhealthy:[0,8,1],burst:[0,6000,1],minutes:[1,25]};
 function validate(s){
  if(!s||s.version!==defaults.version||Object.keys(s).some(k=>!Object.hasOwn(defaults,k)))throw Error('Invalid RF study version or fields.');
  for(const [key,val] of Object.entries(defaults)){
   const x=s[key],range=limits[key];
   if(typeof val!==typeof x||range&&(!Number.isFinite(x)||x<range[0]||x>range[1]||range[2]&&!Number.isInteger(x)))throw Error('Check '+key+' range.');
  }
  if(s.height>=s.orbit)throw Error('Orbital altitude must exceed the station height.');
 }
 function gaussian(seed){
  let state=seed|0,spare=null;
  function u(){state^=state<<13;state^=state>>>17;state^=state<<5;return ((state>>>0)+.5)/4294967296;}
  return ()=>{
   if(spare!==null){const y=spare;spare=null;return y;}
   let x,y,r;do{x=2*u()-1;y=2*u()-1;r=x*x+y*y;}while(r>=1||!r);
   const m=Math.sqrt(-2*Math.log(r)/r);spare=x*m;return y*m;
  };
 }
 function geometry(s,relativity=true,track=false){
  const settings={...L.defaults('signal'),...s,rfVectors:true,rfTrack:track};
  const a=L.site(settings),receiver=scale(a.u,a.radius*1000),pass=L.signal(settings),row=pass.rows[s.frame];
  const links=[];
  for(let id=1;id<=s.count;id++){
   let velocity=null,pos=row.satellite_m,broadcast=s.orbitFix?pos:row.nominal_m,grav=row.gravity_rate,kin=row.motion_rate,rr=row.range_rate_m_s;
   const ageInPass=Math.min(row.time_s,s.age),past=(row.time_s-ageInPass)*96/(60*s.minutes),k=Math.min(95,Math.max(0,Math.floor(past)));
   const integrated=(key,rate)=>row[key]-(pass.rows[k][key]*(1-past+k)+pass.rows[k+1][key]*(past-k))+rate*(s.age-ageInPass)*1e9;
   let gravity_ns=integrated('gravity_ns',grav),motion_ns=integrated('motion_ns',kin);
   if(id!==1){
    // Independently placed circular relays at this epoch, in local sky coordinates.
    const el=[22,38,13,47,29,62,17][id-2]*tau/360,az=(id-2)*2.4;
    const line=a.u.map((v,i)=>Math.sin(el)*v+Math.cos(el)*(a.east[i]*Math.sin(az)+a.north[i]*Math.cos(az)));
    const radius=(L.R+[1100,3000,5200,2300,4100,6000,1600][id-2])*1000,R=norm(receiver);
    const dist=Math.sqrt(radius**2-(R*Math.cos(el))**2)-R*Math.sin(el);
    pos=broadcast=receiver.map((v,i)=>v+line[i]*dist);
    const tangent=sub(a.east,scale(pos,dot(pos,a.east)/radius**2));
    velocity=scale(tangent,Math.sqrt(mu/radius)/norm(tangent));
    rr=dot(line,sub(velocity,scale(a.east,a.v)));
    grav=(-mu/radius-a.phi)/C**2;kin=(a.v**2-mu/radius)/(2*C**2);
    gravity_ns=grav*s.age*1e9;motion_ns=kin*s.age*1e9;
   }
   const d=sub(pos,receiver),range=norm(d),sum=norm(pos)+norm(receiver);
   const elevation=Math.asin(Math.max(-1,Math.min(1,dot(d,a.u)/range)))*360/tau;
   if(!relativity)gravity_ns=motion_ns=grav=kin=0;
   const shapiro=relativity?2*mu/C**3*Math.log((sum+range)/(sum-range))*1e9:0;
   const fspl=2*log(4*Math.PI*range*F/C),power=s.eirp+s.gain-s.loss-fspl;
   const tn=s.temp+290*(10**(s.nf/10)-1),noise=log(1.380649e-23*tn);
   const tx_ns=s.tx,clock=tx_ns+gravity_ns+motion_ns;
   const delay=s.bias+s.group-clock+shapiro;
   const msg={week:s.week,interval:s.itow,toi:s.toi,id,healthy:s.unhealthy!==id,xyz:broadcast,tx_ns,gravity_ns,motion_ns,age_s:s.age};
   links.push({id,...(track?{velocity}:{}),range_m:range,elevation_deg:elevation,shapiro_ns:shapiro,fspl_dB:fspl,power_dBW:power,N0_dBW_Hz:noise,
    cn0_dBHz:power-noise,doppler_Hz:-rr*F/C,gravity_Hz:grav*F,motion_Hz:kin*F,delay_ns:delay,
    residual_Hz:s.lo+F*((s.gravity?0:grav)+(s.motion?0:kin)),msg});
  }
  return {a,receiver,links,...(track?{rows:pass.rows}:{}),pass_s:row.time_s,orbit_m:row.orbit_m};
 }
 // Symmetric Blackman-windowed sinc. The local replica includes the front-end response.
 function filter(x,bw){
  const m=20,h=[],y=new Float64Array(N),f=bw*1e6/fs;
  for(let i=-m;i<=m;i++)h.push((i?Math.sin(Math.PI*f*i)/(Math.PI*i):f)*(.42+.5*Math.cos(Math.PI*i/m)+.08*Math.cos(2*Math.PI*i/m)));
  const sum=h.reduce((a,b)=>a+b);
  for(let k=0;k<h.length;k++)for(let i=0;i<N;i++)y[i]+=x[(i+k-m+N)%N]*(h[k]/sum);
  return y;
 }
 function template(code,n,bw){
  const a=filter(Float64Array.from({length:N},(_,i)=>code[Math.floor(i/n)]),15.944);
  const tx=Math.sqrt(a.reduce((v,x)=>v+x*x,0)/N);
  return filter(a,bw).map(x=>x/tx/Math.SQRT2);
 }
 function shift(x,t){
  const n=Math.floor(t),f=t-n;
  return x.map((_,i)=>{const j=(i-n+N*2)%N;return (1-f)*x[j]+f*x[(j+N-1)%N];});
 }
 function templates(s,l){
  const [ic,qc,tc]=A.codes(l.id),I=template(ic,20,s.band),Q=template(qc,4,s.band);
  const offset=l.delay_ns*1e-9*fs,coarse=Math.round(offset/32)*32,delay=offset-coarse;
  const echo=10**(s.echo/20),ang=tau*s.phase/360;
  const X=shift(I,delay),Y=shift(Q,delay),B=shift(I,delay+s.echoNs*1e-9*fs),D=shift(Q,delay+s.echoNs*1e-9*fs);
  const signals=[];
  for(const i of [1,-1])for(const q of [1,-1]){
   const u=echo*Math.cos(ang),v=echo*Math.sin(ang);
   signals.push([X.map((x,k)=>i*(x+u*B[k])-v*q*D[k]),Y.map((y,k)=>q*(y+u*D[k])+v*i*B[k])]);
  }
  return {I,Q,tc,coarse,signals};
 }
 function spectrum(re,im){
  const n=1024,a=new Float64Array(n),b=new Float64Array(n),p=new Float64Array(n);
  for(let j=0;j+n<=re.length;j+=n){
   for(let i=0,k=0;i<n;i++){
    const w=.5-.5*Math.cos(tau*i/n);a[k]=re[i+j]*w;b[k]=im[i+j]*w;
    let bit=n>>1;while(bit&&(k&bit)){k^=bit;bit>>=1;}k|=bit;
   }
   for(let m=1;m<n;m*=2)for(let k=0;k<m;k++){
    const c=Math.cos(tau*k/(2*m)),s=-Math.sin(tau*k/(2*m));
    for(let i=k;i<n;i+=2*m){
     const x=a[i+m]*c-b[i+m]*s,y=a[i+m]*s+b[i+m]*c;
     a[i+m]=a[i]-x;b[i+m]=b[i]-y;a[i]+=x;b[i]+=y;
    }
   }
   for(let i=0;i<n;i++)p[(i+n/2)%n]+=a[i]**2+b[i]**2;
  }
  return Array.from(p,(v,i)=>({offset_MHz:(i/n-.5)*fs/1e6,psd_dB:log(v/(n*.375*Math.floor(re.length/n)*fs))}));
 }
 // A 12 s FID 0 frame. Full mode clocks every complex sample through the
 // primary ADC. Fast mode projects the remaining epochs onto the same filters.
 async function receive(s,l,progress,wave=null){
  const main=l.id===1,full=s.full&&(main||s.all),frame=A.frame(l.msg);
  const {I,Q,tc,coarse,signals}=templates(s,l);
  const rand=gaussian(s.seed+1729*l.id),jitter=gaussian(s.seed+97*l.id);
  const noise=Math.sqrt(fs/2*10**(-l.cn0_dBHz/10)),max=3.6*Math.sqrt(.5+noise*noise);
  const levels=2**(s.adc-1),step=max/levels,soft=[],trace=[],capture={};
  const R=new Float64Array(N),J=new Float64Array(N);
  const delta=tau*l.residual_Hz/fs,cs=Math.cos(delta),sn=Math.sin(delta);
  let clips=0;
  function adc(signal,phase){
   let c=Math.cos(phase),b=Math.sin(phase);
   const [x,y]=signal;
   for(let i=0;i<N;i++){
    const u=Math.floor((x[i]*c-y[i]*b+noise*rand())/step),v=Math.floor((x[i]*b+y[i]*c+noise*rand())/step);
    if(u>=levels||u< -levels||v>=levels||v< -levels)clips++;
    R[i]=(Math.min(levels-1,Math.max(-levels,u))+.5)*step;
    J[i]=(Math.min(levels-1,Math.max(-levels,v))+.5)*step;
    const z=c*cs-b*sn;b=c*sn+b*cs;c=z;
   }
  }
  function corr(x,y,r){
   let a=0,b=0;for(let i=0;i<N;i++){a+=x[i]*r[i];b+=y[i]*r[i];}
   return [a,b];
  }
  const energy=corr(Q,I,Q)[0],ie=corr(I,Q,I)[0],adj=corr(Q,I,shift(Q,1))[0]/energy;
  const sig=Math.sqrt(noise**2+step**2/12),sigma=sig/Math.sqrt(energy);
  let peak=0,best=-1,refs,table,phase=0,freq=0,good=0,errors=0;
  let total=[0,0,0],epochClips=0,phaseSquares=0;
  const pilot=k=>[-1,-1,-1,1][k%4]*tc[k>>2]; // S0, zero tertiary offset for this test profile
  const projected=(v,c,b,r)=>[v[0]*c-v[1]*b+r*rand(),v[0]*b+v[1]*c+r*rand()];
  for(let k=0;k<6000;k++){
   if(full&&k%100===0)await progress(k,l.id);
   const q=pilot(k),idx=2*frame[k]+ +(q<0),angle=delta*k*N+jitter()*s.jitter*tau/360;
   if(!k||full||wave)adc(signals[idx],angle);
   if(wave){
    for(let i=0;i<N;i++){wave[(k*N+i)*2]=R[i]/max;wave[(k*N+i)*2+1]=J[i]/max;}
    if((k+1)*2*N===wave.length)return;
    continue;
   }
   if(!k){
    epochClips=clips;
    const bins=[];
    for(let j=-20;j<=20;j++){
     const [x,y]=corr(R,J,shift(Q,j)),p=(x*x+y*y)/energy**2;
     bins.push({lag_samples:j,power:p});if(p>best){best=p;peak=j;}
    }
    if(main){
     capture.search=bins;capture.spectrum=spectrum(R,J);
     capture.adc=Array.from(R.slice(0,4096),(i,n)=>({sample:n,i,q:J[n]}));
     // Real S-band segment from the noiseless delayed complex envelope, 4 samples/carrier cycle.
     capture.rf=Array.from({length:8192},(_,n)=>{
      const t=n/(4*F),u=t*fs,i=Math.floor(u),a=u-i;
      const [x,y]=signals[idx],p=tau*(F+l.doppler_Hz+l.gravity_Hz+l.motion_Hz)*t+angle;
      return {ns:t*1e9,voltage:((1-a)*x[i]+a*x[i+1])*Math.cos(p)-((1-a)*y[i]+a*y[i+1])*Math.sin(p)};
     });
    }
    refs=[shift(I,peak),...[-1,0,1].map(v=>shift(Q,peak+v))];
    table=signals.map(([x,y])=>refs.map(r=>corr(x,y,r)));
   }
   const half=delta*N/2,atten=half?Math.sin(half)/half:1;
   const c=atten*Math.cos(angle+half),b=atten*Math.sin(angle+half);
   const z=refs.map((r,i)=>(!k||full?corr(R,J,r):projected(table[idx][i],c,b,sig*Math.sqrt(i?energy:ie))).map(x=>x/(i?energy:ie)));
   const obs=Math.atan2(-z[2][0]*q,z[2][1]*q);
   if(!k)phase=obs;
   const err=Math.atan2(Math.sin(obs-phase),Math.cos(obs-phase));
   phaseSquares+=err*err;if(Math.abs(err)<1)good++;
   freq+=.026*err;phase+=.24*err;
   const co=Math.cos(phase),si=Math.sin(phase);
   const data=z[0][0]*co+z[0][1]*si;
   const v=k>=3000-Math.floor(s.burst/2)&&k<3000+Math.ceil(s.burst/2)?0:data;
   soft.push(Math.max(-24,Math.min(24,2*v*ie/(sig*sig))));
   errors+=+(v<0)!==frame[k];
   for(let h=0;h<3;h++)total[h]+=q*(z[h+1][1]*co-z[h+1][0]*si);
   if(main)trace.push({symbol:k,time_s:k/500,tx:frame[k],soft:soft[k],decision:+(v<0),prompt:v,phase_error_deg:err*360/tau,loop_Hz:freq*500/tau});
   phase+=freq;
  }
  const [early,prompt,late]=total,side=Math.max(early,late);
  const frac=(late>=early?1:-1)*Math.max(0,Math.min(1,(side-adj*prompt)/Math.max(1e-12,(1-adj)*(prompt+side))));
  const estimate=(coarse+peak+frac)*1e9/fs;
  const dec=A.read(soft),message=dec.message;
  const acquired=best/(2*sigma**2)>7&&good>4200;
  const status=l.elevation_deg<s.mask?'Masked':!acquired?'No lock':!dec.locked?'No sync':!message?'SB2 rejected':!message.healthy?'Unhealthy':'Used';
  const result={id:l.id,sampled_symbols:full?6000:1,status,elevation_deg:l.elevation_deg,cn0_dBHz:l.cn0_dBHz,phase_rms_deg:Math.sqrt(phaseSquares/6000)*360/tau,lock_pct:100*good/6000,errors,
    measured_m:acquired?l.range_m+C*estimate*1e-9:null,tracking_ns:acquired?estimate-l.delay_ns:null,
    expected_delay_ns:l.delay_ns,estimated_delay_ns:acquired?estimate:null,clipped_pct:100*(full?clips/6000:epochClips)/N,
    peak_samples:peak,coarse_samples:coarse,frequency_Hz:freq*500/tau,frame:dec};
  return {result,trace,capture};
 }
 function fix(s,geo,links,gravity,motion,path){
  const rows=[];
  for(const link of links){
   if(link.status!=='Used')continue;
   const v=link.frame.message,d=sub(v.xyz,geo.receiver),range=norm(d),e=scale(d,1/range);
   const sum=norm(v.xyz)+norm(geo.receiver);
   const rel=2*mu/C**3*Math.log((sum+range)/(sum-range))*1e9;
   const adjust=v.tx_ns+(gravity?v.gravity_ns:0)+(motion?v.motion_ns:0)-(path?rel:0)-(s.delayFix?s.group:0);
   const bias=link.measured_m-range+C*adjust*1e-9;
   rows.push({h:[-dot(e,geo.a.east),-dot(e,geo.a.north),-dot(e,geo.a.u),1],bias_m:bias,rr_m_s:0,clean_m:bias,raw_m:bias});
  }
  const x=L.solve(rows);if(!x)return null;
  return {east_m:x.east_m,north_m:x.north_m,up_m:x.up_m,position_m:x.position_m,clock_ns:x.clock_ns,time_error_ns:x.clock_ns-s.bias,pdop:x.pdop};
 }
 async function trial(s,progress,physical){
  const geo=geometry(s,physical),links=[];
  let trace,capture;
  for(const l of geo.links){
   if(l.id>1&&l.elevation_deg<s.mask){links.push({id:l.id,status:'Masked',elevation_deg:l.elevation_deg,cn0_dBHz:l.cn0_dBHz});continue;}
   const r=await receive(s,l,(n,id)=>progress(n,id,physical));
   if(l.id===1)({trace,capture}=r);
   links.push(r.result);
  }
  const solve=(g,v,p)=>fix(s,geo,links,g,v,p&&physical);
  return {links,trace,capture,geometry:geo,fs,selected:solve(s.gravity,s.motion,s.path),corrected:solve(true,true,true),
    noGravity:solve(false,true,true),noMotion:solve(true,false,true),noPath:solve(true,true,false),uncorrected:solve(false,false,false)};
 }
 async function run(s,progress=async()=>{}){
  validate(s);
  const result=await trial(s,progress,true);
  if(s.pair){
   const {links,selected,geometry}=await trial(s,progress,false);
   result.control={links,selected,geometry};
  }
  return result;
 }
 async function stimulus(s,id,epochs){
  validate(s);
  if(!Number.isInteger(epochs)||epochs<1||epochs>50||!Number.isInteger(id)||id<1||id>8)throw Error('Invalid I/Q reference.');
  const link=geometry({...s,count:Math.max(id,s.count)}).links[id-1],wave=new Float32Array(epochs*2*N);
  await receive({...s,full:false},link,null,wave);
  return {wave,link,fs};
 }
 return {run,validate,defaults,limits,geometry,stimulus};
})();
if(typeof module==='object')module.exports=AFSRF;
