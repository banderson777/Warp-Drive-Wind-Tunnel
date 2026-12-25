'use strict';
const Lunar=(()=>{
 const node=typeof module==='object',G=node?require('./gravity'):Gravity,A=node?require('./astronomy.browser.min'):Astronomy;
 const R=G.models.moon.R,GM=G.models.moon.gm,C=299792458,D=86400,r=Math.PI/180,W=2*Math.PI/(27.32166*D),FC=2492028000;
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,k)=>a.map(x=>x*k);
 const dot=(a,b)=>a.reduce((t,x,i)=>t+x*b[i],0),norm=a=>Math.hypot(...a),unit=a=>scale(a,1/norm(a));
 const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
 const rotate=([x,y,z],q)=>[x*Math.cos(q)-y*Math.sin(q),x*Math.sin(q)+y*Math.cos(q),z];
 const mean=a=>a.reduce((s,x)=>s+x,0)/a.length,rms=a=>Math.sqrt(mean(a.map(x=>x*x)));
 const panels={atlas:'Lunar Time Atlas',clock:'Atomic Clock Laboratory',signal:'AFS Signal Simulator',nav:'Lunar Navigation Simulator',transfer:'Relativistic Time Transfer',validation:'Experimental Validation'};
 const scenarios={
  landing:['South pole landing',{panel:'nav',lat:-89.5,lon:35,height:0,navHours:.5,layout:'polar',count:12,mask:10,frame:72}],
  mascon:['Mascon crossing',{panel:'signal',lat:17,lon:59,height:0,orbit:100,minutes:12,ephemeris:false}],
  regional:['Regional clock synchronization',{panel:'clock',days:7,sync:24}],
  interop:['Interoperability testing',{panel:'nav',lat:-85,lon:0,height:0,layout:'polar',count:5,navHours:1,sys:false,frame:12}],
  failure:['Relativistic correction failure',{panel:'nav',gravity:false,motion:true,count:24,frame:32}],
  optimize:['Constellation optimization',{panel:'nav',count:18,navHours:24,frame:30}]
 };
 const sites=['A','B','C','D'];
 const limits={
  plot:[0,20,1],days:[.01,365],degree:[2,64,1],tolerance:[.001,1e6],frequency:[-1e6,1e6],aging:[-1e5,1e5],noise:[0,1e6],bias:[-1e7,1e7],sync:[0,8760],seed:[1,999999,1],
  orbit:[40,15000],minutes:[1,25],cn0:[10,65],tx:[-1e4,1e4],group:[0,1e4],residualHz:[-2000,2000],chip:[-12,12,1],symbol:[0,1,1],
  count:[4,36,1],alt:[500,16000],tilt:[0,180],mask:[0,85],navHours:[.05,168],sigma:[0,100],usa:[-1e4,1e4],esa:[-1e4,1e4],jaxa:[-1e4,1e4],descent:[0,100],terrain:[0,60],phase:[0,360],
  asym:[-1000,1000],turn:[0,5000],frame:[0,96,1],target:[1,3,1]
 };
 for(const suffix of ['','B','C','D']){
  limits['lat'+suffix]=[-90,90];limits['lon'+suffix]=[-180,180];limits['height'+suffix]=[0,500];
 }
 const flags=['tides','gravity','motion','ephemeris','sys','periodic','perturb'];
 const options={layer:['rate','drift','range','gravity','potential','tide','sync'],component:['I','Q'],layout:['walker','polar'],compare:['regional','transfer','clock']};
 function defaults(panel='atlas'){
  return {revision:'lunar-1',plot:0,panel,scenario:'custom',ms:Date.UTC(2026,0,1),days:1,frame:48,lat:17,lon:59,height:25,latB:17,lonB:-121,heightB:25,
    latC:-89,lonC:0,heightC:25,latD:0,lonD:90,heightD:25,degree:64,layer:'rate',target:1,tolerance:1,tides:true,
    frequency:0,aging:0,noise:1,bias:0,sync:0,seed:731,orbit:100,minutes:12,cn0:45,tx:2,group:0,residualHz:250,chip:3,symbol:1,component:'Q',
    count:18,alt:4800,tilt:78,mask:5,navHours:12,sigma:.3,usa:0,esa:9,jaxa:-6,descent:15,terrain:12,phase:0,layout:'walker',
    gravity:true,motion:true,ephemeris:true,sys:true,perturb:true,periodic:true,asym:3,turn:100,compare:'regional',samples:[]};
 }
 function preset(k){return {...defaults(),...scenarios[k][1],scenario:k};}
 function validate(s){
  if(s?.revision!=='lunar-1'||!Object.hasOwn(panels,s.panel)||typeof s.panel!=='string'||typeof s.scenario!=='string'||
     (s.scenario!=='custom'&&!Object.hasOwn(scenarios,s.scenario))||!Number.isInteger(s.ms)||s.ms<Date.UTC(1900,0)||s.ms>=Date.UTC(2101,0))throw Error('Check laboratory version and UTC start date (1900–2100).');
  for(const [k,[lo,hi,int]] of Object.entries(limits))if(!Number.isFinite(s[k])||s[k]<lo||s[k]>hi||int&&!Number.isInteger(s[k]))throw Error('Check '+k+' ('+lo+' to '+hi+').');
  if(Object.keys(s).some(k=>!Object.hasOwn(defaults(),k))||s.panel!=='validation'&&s.samples?.length)throw Error('Unexpected data in lunar study.');
  if(flags.some(k=>typeof s[k]!=='boolean')||Object.keys(options).some(k=>!options[k].includes(s[k])))throw Error('Invalid model option.');
  if(!Array.isArray(s.samples)||s.samples.length>1000||s.samples.some((v,i)=>!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite)||v[0]<0||v[0]>365*D||i&&v[0]<=s.samples[i-1][0]||Math.abs(v[1])>1e15||v[2]<1e-9||v[2]>1e12))throw Error('Use up to 1,000 increasing times (0–365 days) with finite observations and positive uncertainties.');
  if(JSON.stringify(s).length>110000)throw Error('Observation exceeds the notebook entry limit.');
 }
 function random(seed){
  let j=seed;const u=()=>((j=Math.imul(j,1664525)+1013904223>>>0)+.5)/4294967296;
  return ()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
 }
 function unitSite(lat,lon){return [Math.cos(r*lat)*Math.cos(r*lon),Math.cos(r*lat)*Math.sin(r*lon),Math.sin(r*lat)];}
 function site(s,i=0){
  const k=i?sites[i]:'',lat=s['lat'+k],lon=s['lon'+k],height=s['height'+k],radius=R+height;
  const phi=G.point(G.field({...G.defaults(),height,degree:s.degree},'full'),lat,lon);
  const v=W*radius*1000*Math.cos(lat*r),u=unitSite(lat,lon),east=unitSite(0,lon+90);
  return {lat,lon,height,radius,u,east,north:cross(u,east),v,phi:phi.phi-GM*1e6/radius,g:GM*1000/radius**2+phi.g};
 }
 function environment(ms){
  const t=A.MakeTime(new Date(ms)),axis=A.RotationAxis('Moon',t),{x,y,z}=axis.north;
  const pole=[x,y,z],node=unit([-y,x,0]),q=axis.spin*r;
  const X=add(scale(node,Math.cos(q)),scale(cross(pole,node),Math.sin(q))),Y=cross(pole,X);
  const vec=v=>[v.x,v.y,v.z],moon=vec(A.GeoMoon(t)),earth=vec(A.HelioVector('Earth',t));
  return [moon,add(moon,earth)].map((p,i)=>{
    const d=norm(p)*149597870.7,dir=scale(unit(p),-1);
    return {unit:[dot(dir,X),dot(dir,Y),dot(dir,pole)],d,k:-(i?132712440041.28:398600.435507)*1e6/d**3};
  });
 }
 const tide=(site,env)=>env.reduce((a,o)=>a+o.k*site.radius**2*(3*dot(o.unit,site.u)**2-1)/2,0);
 const rate=(a,t=[])=>(a.phi-a.v**2/2+tide(a,t))/C**2;
 function clocks(s){
  const ss=sites.map((_,i)=>site(s,i)),a=ss[0],b=ss[s.target],dt=s.days*D/96,rand=random(s.seed);
  let drift=[0,0,0,0],last=[0,0,0,0],osc=s.bias,variance=0,reset=0;
  const rows=Array.from({length:97},(_,i)=>{
    const time_s=i*dt,env=s.tides?environment(s.ms+time_s*1000):[],base=rate(a,env);
    const rates=ss.map(v=>(rate(v,env)-base)*1e9);
    const old=drift[s.target];
    if(i)drift=drift.map((v,k)=>v+dt*(last[k]+rates[k])/2);
    const steps=s.sync?Math.floor((time_s+1e-7)/(s.sync*3600)):0;
    const span=i?(steps>reset?Math.max(0,time_s-steps*s.sync*3600):dt):0;
    if(steps>reset){osc=0;variance=0;}
    const freq=(s.frequency+s.aging*(time_s-span/2)/D)*1e-12;
    const noise=s.noise*1e-12*Math.sqrt(span)*rand();
    // A phase reset discards earlier noise from phase, but not from frequency stability.
    const fullNoise=noise+(i&&steps>reset?s.noise*1e-12*Math.sqrt(Math.max(0,dt-span))*rand():0);
    const y=i?(s.frequency+s.aging*(time_s-dt/2)/D)*1e-12+fullNoise/dt+(drift[s.target]-old)*1e-9/dt:freq+rates[s.target]*1e-9;
    osc+=(freq*span+noise)*1e9+(drift[s.target]-old)*span/dt;
    variance+=s.noise**2*1e-6*span;reset=steps;last=rates;
    return {time_s,rate_ns_day:rates[s.target]*D,B_ns:drift[1],C_ns:drift[2],D_ns:drift[3],delta_ns:drift[s.target],
      range_m:drift[s.target]*C/1e9,tidal_phi_difference_J_kg:tide(b,env)-tide(a,env),clock_ns:osc,
      noise_sigma_ns:Math.sqrt(variance),fractional_frequency:y,resets:steps};
  });
  const stability=[];
  for(let k=1;k<=32;k*=2){
    const vals=rows.slice(1).map(v=>v.fractional_frequency),z=[];
    for(let j=0;j+2*k<=vals.length;j++)z.push(mean(vals.slice(j,j+k))-mean(vals.slice(j+k,j+2*k)));
    stability.push({tau_s:dt*k,overlapping_allan_deviation:rms(z)/Math.SQRT2,white_fm_expectation:s.noise*1e-12/Math.sqrt(dt*k)});
  }
  return {rows,stations:ss,stability};
 }
 // Dominant terms of the TCL–TCG model in Lunar Time in General Relativity, Table 2.
 function periodic(ms){
  const d=A.MakeTime(new Date(ms)).tt,M=(134.9633964+13.06499295*d)*r,E=(357.5291092+.98560028*d)*r,
    L=(297.8501921+12.19074912*d)*r,F=(93.272095+13.22935024*d)*r;
  return [-.471,-.0128,-.0005,-.0927,-.0587,-.0025,.01,.0013].reduce((sum,c,i)=>sum+c*Math.sin([M,2*M,3*M,2*L-M,2*L,2*L+M,E,2*F-2*L][i]),0);
 }
 function transfer(s){
  const a=site(s),dt=s.days*D/96,start=periodic(s.ms);
  let proper=0,last=0;
  const rows=Array.from({length:97},(_,i)=>{
    const time_s=dt*i,ms=s.ms+time_s*1000,env=environment(ms),f=rate(a,s.tides?env:[]);
    if(i)proper+=(f+last)*dt/2*1e6;last=f;
    const period=s.periodic?periodic(ms)-start:0,tcl=(60.2147-1.4769)*time_s/D+period;
    const clock=tcl+proper+s.bias*.001,light=env[0].d*1000/C;
    const forward=light*1e6+clock+s.asym*.0005,reverse=light*1e6-clock-s.asym*.0005;
    const estimate=(forward-reverse)/2;
    return {time_s,TCL_minus_TCG_us:-1.4769*time_s/D+period,periodic_us:period,TCL_minus_TT_us:tcl,proper_minus_TCL_us:proper,
      lunar_minus_TT_us:clock,one_way_s:light,round_trip_s:2*light+s.turn/1000,forward_stamp_us:forward,reverse_stamp_us:reverse,
      two_way_offset_us:estimate,residual_ns:(estimate-clock)*1e3};
  });
  return {rows};
 }
 function parse(text){
  const lines=text.trim().split(/\r?\n/);
  if(lines.shift().trim()!=='elapsed_s,observed_ns,sigma_ns'||!lines.length||lines.length>1000)throw Error('Expected elapsed_s,observed_ns,sigma_ns and 1–1,000 rows.');
  const samples=lines.map((line,i)=>{
    const v=line.split(',');if(v.length!==3||v.some(x=>!x.trim()||!Number.isFinite(Number(x))))throw Error('Invalid numeric fields at line '+(i+2));
    return v.map(Number);
  });
  validate({...defaults('validation'),samples});return samples;
 }
 function comparison(s){
  const theory=s.compare==='transfer'?transfer(s):clocks(s),key={transfer:'lunar_minus_TT_us',regional:'delta_ns',clock:'clock_ns'}[s.compare];
  const k=s.compare==='transfer'?1000:1;
  const model=t=>{
    if(t>s.days*D+1e-6)throw Error('Increase the duration to cover all measurement times.');
    const q=Math.min(96,t*96/(s.days*D)),i=Math.min(95,Math.floor(q));
    return k*(theory.rows[i][key]*(1-(q-i))+theory.rows[i+1][key]*(q-i));
  };
  const rand=random(s.seed+1),demo=!s.samples.length;
  const data=demo?Array.from({length:33},(_,i)=>{const t=i*s.days*D/32;return [t,model(t)+.12+.18*rand(),.18];}):s.samples;
  const rows=data.map(([time_s,observed_ns,sigma_ns])=>{
    const model_ns=model(time_s),residual_ns=observed_ns-model_ns;
    return {time_s,observed_ns,sigma_ns,model_ns,residual_ns,z:residual_ns/sigma_ns};
  });
  const weights=rows.map(v=>1/v.sigma_ns**2),sum=weights.reduce((a,b)=>a+b,0);
  const bias=rows.reduce((a,v,i)=>a+weights[i]*v.residual_ns,0)/sum;
  return {rows,demo,bias_ns:bias,bias_se_ns:1/Math.sqrt(sum),rmse_ns:rms(rows.map(v=>v.residual_ns)),
    reduced_chi2:rows.length>1?rows.reduce((a,v,i)=>a+(v.residual_ns-bias)**2*weights[i],0)/(rows.length-1):null};
 }
 // Linearized equal-weight range and range-rate fits. Last coordinate is clock in meters.
 function solve(links,responses=false,project=false){
  if(links.length<4)return null;
  const mat=Array.from({length:4},(_,i)=>Array.from({length:12},(_,j)=>{
    if(j>=4&&j<8)return +(i===j-4);
    return links.reduce((v,l)=>v+l.h[i]*(j<4?l.h[j]:l[['bias_m','rr_m_s','clean_m','raw_m'][j-8]]),0);
  }));
  for(let i=0;i<4;i++){
    let p=i;
    for(let j=i+1;j<4;j++)if(Math.abs(mat[j][i])>Math.abs(mat[p][i]))p=j;
    if(Math.abs(mat[p][i])<1e-10)return null;
    [mat[i],mat[p]]=[mat[p],mat[i]];
    const d=mat[i][i];mat[i]=mat[i].map(v=>v/d);
    for(let j=0;j<4;j++)if(j!==i){const a=mat[j][i];mat[j]=mat[j].map((v,k)=>v-a*mat[i][k]);}
  }
  const col=i=>mat.slice(0,3).map(v=>v[i]);
  return {pdop:Math.sqrt(mat[0][4]+mat[1][5]+mat[2][6]),tdop:Math.sqrt(mat[3][7]),east_m:mat[0][8],north_m:mat[1][8],up_m:mat[2][8],
    position_m:norm(col(8)),clock_ns:mat[3][8]*1e9/C,velocity_m_s:norm(col(9)),drift_ns_s:mat[3][9]*1e9/C,
    // Columns of (HᵀH)⁻¹ Hᵀ map range biases to ENU and clock (all metres).
    ...(project?{columns:links.map(({h})=>mat.map(row=>h.reduce((s,v,i)=>s+v*row[i+4],0)))}:{}),
    ...(responses?{response1:[...col(10),mat[3][10]*1e9/C],response2:[...col(11),mat[3][11]*1e9/C]}:{}),
    corrected_m:norm(col(10)),uncorrected_m:norm(col(11))};
 }
 const providers=['NASA','ESA','JAXA'];
 function linksAt(s,a,t,noise){
  const landing=s.scenario==='landing',drop=landing?s.descent*(1-t/(s.navHours*3600)):0;
  const origin=scale(a.u,a.radius+drop),vel=add(scale(a.east,a.v*(1+drop/a.radius)),scale(a.u,landing?-s.descent*1000/(3600*s.navHours):0));
  const links=[];
  for(let j=0;j<s.count;j++){
    const id=j%3,rad=R+s.alt*(1+(id-1)*.09),n=Math.sqrt(GM/rad**3);
    const az=(j*137.507764+s.phase)*r,inc=s.tilt*r;
    let X,Y,phase;
    if(s.layout==='polar'){
      // A synthetic cluster near southern culmination at t=0.
      const rho=(12+50*((j*.618034)%1))*r;
      X=[Math.sin(rho)*Math.cos(az),Math.sin(rho)*Math.sin(az),-Math.cos(rho)];
      Y=unit(cross([Math.cos(az+.6),Math.sin(az+.6),0],X));
      phase=0;
    }else{
      const planes=Math.max(2,Math.round(Math.sqrt(s.count))),node=2*Math.PI*(j%planes)/planes;
      X=[Math.cos(node),Math.sin(node),0];Y=[-Math.sin(node)*Math.cos(inc),Math.cos(node)*Math.cos(inc),Math.sin(inc)];
      phase=az;
    }
    const q=phase+n*t;
    const p=rotate(scale(add(scale(X,Math.cos(q)),scale(Y,Math.sin(q))),rad),-W*t);
    const v=rotate(scale(add(scale(X,-Math.sin(q)),scale(Y,Math.cos(q))),rad*n*1000),-W*t);
    const d=sub(p,origin),line=unit(d),e=dot(line,a.east),north=dot(line,a.north),up=dot(line,a.u);
    const el=Math.asin(Math.min(1,Math.max(-1,up)))/r,angle=(Math.atan2(e,north)/r+360)%360;
    const horizon=s.mask+(landing?s.terrain*(.5+.5*Math.cos(3*angle*r))*Math.exp(-drop/3):0);
    const vis=el>=horizon;
    const gravity=(-GM*1e6/rad-(a.phi+GM*1e6*(1/a.radius-1/(a.radius+drop))))/C**2;
    const motion=(dot(vel,vel)-dot(v,v))/(2*C**2);
    const unmodeled=(s.gravity?0:gravity)+(s.motion?0:motion);
    const system=[s.usa,s.esa,s.jaxa][id],sys=s.sys?0:system;
    const eph=3*Math.sin(q+j)*dot(line,unit(p)),common=s.bias*1e-9*C;
    const clean_m=common+s.sigma*noise();
    // Simulated message clock residuals apply to transmission time, hence the minus sign.
    const bias_m=clean_m-C*(t*unmodeled+sys*1e-9)+(s.ephemeris?0:eph);
    const raw_m=clean_m-C*(t*(gravity+motion)+system*1e-9)+eph;
    const rr_m_s=-C*unmodeled+s.sigma*noise()/60+(s.ephemeris?0:3*n*Math.cos(q+j)*dot(line,unit(p)));
    links.push({radial_los:dot(line,unit(p)),id:j+1,provider:providers[id],az_deg:angle,elevation_deg:el,horizon_deg:horizon,visible:vis,
      range_m:norm(d)*1000,range_rate_m_s:dot(sub(v,vel),line),clock_residual_ns:t*unmodeled*1e9+sys,
      h:[-e,-north,-up,1],bias_m,rr_m_s,clean_m,raw_m});
  }
  return links;
 }
 function navigation(s,optimize=true){
  const a=site(s),noise=random(s.seed),dt=s.navHours*3600/96;
  let sky;
  const rows=Array.from({length:97},(_,i)=>{
    const time_s=i*dt,links=linksAt(s,a,time_s,noise),used=links.filter(l=>l.visible),fit=solve(used);
    if(i===s.frame)sky=links;
    return {time_s,height_km:s.height+(s.scenario==='landing'?s.descent*(1-i/96):0),visible:used.length,
      pdop:null,tdop:null,east_m:null,north_m:null,up_m:null,position_m:null,clock_ns:null,velocity_m_s:null,drift_ns_s:null,corrected_m:null,uncorrected_m:null,...fit};
  });
  const ok=rows.filter(v=>v.pdop!=null);
  const stats={coverage_pct:100*ok.length/rows.length,mean_pdop:ok.length?mean(ok.map(v=>v.pdop)):null,rms_m:ok.length?rms(ok.map(v=>v.position_m)):null};
  const candidates=[];
  if(optimize&&s.scenario==='optimize'){
    for(const layout of ['walker','polar'])for(const tilt of layout==='polar'?[s.tilt]:[45,70,90])for(const phase of [0,45,90]){
      const a=navigation({...s,layout,tilt,phase},false);
      candidates.push({layout,tilt,phase,...a.stats});
    }
    candidates.sort((a,b)=>b.coverage_pct-a.coverage_pct||(a.mean_pdop??Infinity)-(b.mean_pdop??Infinity));
  }
  return {rows,sky,stats,candidates};
 }
 // PRN 1 primary code epochs, LSIS v1 Appendix C & D.
 const codes={};
 function code(component){
  if(codes[component])return codes[component];
  let seq=[];
  if(component==='I'){
    let a=2047,b=0x514;
    for(let i=0;i<2046;i++){
      seq.push((a^b)>>10);
      a=(a*2&2047)|((a>>10^a>>1)&1);b=(b*2&2047)|((b>>10^b>>7^b>>4^b>>1)&1);
    }
  }else{
    const l=Array(10223).fill(0);
    for(let i=1;i<10223;i++)l[i*i%10223]=1;
    seq=l.map((q,i)=>q^l[(i+5111)%10223]);seq.splice(411,0,0,1,1,0,1,0,0);
  }
  return codes[component]=seq;
 }
 function acquire(s,frac){
  const bits=code(s.component),N=bits.length,rate=N/.002,noise=random(s.seed+19),amp=Math.sqrt(rate/(2*10**(s.cn0/10)));
  const chips=bits.map(v=>1-2*v),symbol=s.component==='I'?1-2*s.symbol:1;
  const samples=chips.map((_,i)=>{
    const z=(i-s.chip-frac+2*N)%N,k=Math.floor(z),u=z-k;
    const b=symbol*(chips[k]*(1-u)+chips[(k+1)%N]*u),p=2*Math.PI*s.residualHz*i/rate;
    return {chip:i,code:bits[i],I:b*Math.cos(p)+amp*noise(),Q:b*Math.sin(p)+amp*noise()};
  });
  const bins=[],re=new Float64Array(N),im=new Float64Array(N);
  let peak={power:-1};
  for(let hz=-2000;hz<=2000;hz+=250){
    for(let i=0;i<N;i++){
      const a=2*Math.PI*hz*i/rate,c=Math.cos(a),b=Math.sin(a),x=samples[i];
      re[i]=x.I*c+x.Q*b;im[i]=x.Q*c-x.I*b;
    }
    for(let k=-16;k<=16;k++){
      let x=0,y=0;
      for(let i=0;i<N;i++){const bit=chips[(i-k+N)%N];x+=bit*re[i];y+=bit*im[i];}
      const cell={delay_chips:k,doppler_Hz:hz,power:(x*x+y*y)/(N*N),symbol:x<0?1:0};
      bins.push(cell);if(cell.power>peak.power)peak=cell;
    }
  }
  return {samples,bins,peak};
 }
 function signal(s){
  if(s.height>=s.orbit)throw Error('Set the orbital altitude above station A.');
  const siteA=site(s),radius=R+s.orbit,T=s.minutes*60,dt=T/96,n=Math.sqrt(GM/radius**3),a=siteA.u,b=siteA.east;
  const radial=q=>add(scale(a,Math.cos(q)),scale(b,Math.sin(q)));
  const nominal=t=>scale(radial(n*(t-T/2)+W*T/2),radius);
  const f=G.field({...G.defaults(),degree:s.degree},'full');
  const departure=(p,t)=>{
    const v=rotate(p,-W*t),h=norm(p);
    return G.point({...f,r:h},Math.asin(v[2]/h)/r,Math.atan2(v[1],v[0])/r).phi;
  };
  function accel(p,t){
    const central=scale(p,-GM/norm(p)**3);
    if(!s.perturb)return central;
    return central.map((v,i)=>{
      const lo=p.slice(),hi=p.slice();lo[i]-=.01;hi[i]+=.01;
      return v-(departure(hi,t)-departure(lo,t))/20000;
    });
  }
  function step(p,v,t){
    const k1=accel(p,t),v2=add(v,scale(k1,dt/2)),k2=accel(add(p,scale(v,dt/2)),t+dt/2);
    const v3=add(v,scale(k2,dt/2)),k3=accel(add(p,scale(v2,dt/2)),t+dt/2);
    const v4=add(v,scale(k3,dt)),k4=accel(add(p,scale(v3,dt)),t+dt);
    const sum=(x,a,b,c,d)=>add(x,scale(add(add(a,d),scale(add(b,c),2)),dt/6));
    return [sum(p,v,v2,v3,v4),sum(v,k1,k2,k3,k4)];
  }
  let p=nominal(0),v=scale(radial((W-n)*T/2+Math.PI/2),n*radius),priorG=0,priorV=0,dg=0,dv=0;
  const chipRate=code(s.component).length/.002;
  const rowCount=s.rfTrack?97+Math.ceil(13/dt):97;
  const rows=Array.from({length:rowCount},(_,i)=>{
    const t=i*dt,rx=rotate(scale(a,siteA.radius),W*t),vr=rotate(scale(b,siteA.v),W*t);
    const d=sub(p,rx),los=unit(d),range=norm(d)*1000,rr=dot(sub(scale(v,1000),vr),los);
    const el=Math.asin(Math.min(1,Math.max(-1,dot(los,unit(rx)))))/r;
    const extra=s.perturb?departure(p,t):0,phi=-GM*1e6/norm(p)+extra;
    const grav=(phi-siteA.phi)/C**2,kin=(siteA.v**2-dot(v,v)*1e6)/(2*C**2);
    if(i){dg+=dt*(priorG+grav)/2;dv+=dt*(priorV+kin)/2;}
    priorG=grav;priorV=kin;
    const orbit_m=norm(sub(p,nominal(t)))*1000,along=range-norm(sub(nominal(t),rx))*1000;
    const clock=(s.gravity?0:dg)+(s.motion?0:dv)+s.tx*1e-9;
    const error=(s.ephemeris?0:along)+C*(s.group*1e-9-clock);
    const row={time_s:t,...(s.rfVectors?{satellite_m:scale(rotate(p,-W*t),1000),nominal_m:scale(rotate(nominal(t),-W*t),1000),gravity_rate:grav,motion_rate:kin}:{}),elevation_deg:el,visible:el>=s.mask,range_m:range,range_rate_m_s:rr,geometric_delay_ms:range/C*1000,
      doppler_Hz:-rr*FC/C,relativistic_Hz:FC*(grav+kin),gravity_ns:dg*1e9,motion_ns:dv*1e9,clock_ns:clock*1e9,
      perturbation_phi_J_kg:extra,orbit_m,los_orbit_m:along,residual_m:error,reference_range_m:range-(s.ephemeris?0:along),pseudorange_m:range+C*(s.group*1e-9-clock),
      SISE_pos_m:Math.hypot(s.ephemeris?0:orbit_m,C*(clock-s.group*1e-9)),code_shift_chips:error*chipRate/C};
    if(i<rowCount-1)[p,v]=step(p,v,t);
    return row;
  });
  if(s.rfTrack)return {rows};
  const q=rows[s.frame].code_shift_chips;
  return {rows,chipRate,carrier_Hz:FC,coarse_chips:Math.round(q),...acquire(s,q-Math.round(q))};
 }
 function run(s){
  validate(s);
  return ({atlas:clocks,clock:clocks,signal,nav:navigation,transfer,validation:comparison})[s.panel](s);
 }
 return {linksAt,site,rate,tide,environment,unitSite,panels,scenarios,sites,limits,defaults,preset,validate,parse,solve,code,run,signal,clocks,navigation,transfer,comparison,FC,C,D,R,W};
})();
if(typeof module==='object')module.exports=Lunar;
