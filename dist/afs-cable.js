'use strict';
// Cabled waveform plans carry data, never device commands or network endpoints.
const AFSCable=(()=>{
 const node=typeof module==='object',M=node?require('./afs-rf'):AFSRF,L=node?require('./lunar'):Lunar,
       A=node?require('./afs-codec'):AFSCodec,G=node?require('./gravity'):Gravity;
 const F=L.FC,C=L.C,mu=G.models.moon.gm*1e9,dt=.02;
 const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),norm=a=>Math.hypot(...a);
 const rates=[16e6,20e6,20460000,24e6,25e6,30720000];
 const defaults={rate:20460000,seconds:12,source:1,moving:false,gravity:true,motion:true,path:true,rangePower:false};
 function validate(m,p){
  M.validate(m);
  if(!p||Object.keys(p).some(k=>!Object.hasOwn(defaults,k))||Object.keys(defaults).some(k=>typeof p[k]!==typeof defaults[k])||
    !rates.includes(p.rate)||![.1,1,12].includes(p.seconds)||!Number.isInteger(p.source)||p.source<0||p.source>8)throw Error('Check cable waveform settings.');
 }
 function trajectory(m,p,geo,l,t){
  const r=norm(geo.receiver);
  let range=l.range_m,radius=norm(l.msg.xyz),g=l.msg.gravity_ns+l.gravity_Hz/F*t*1e9,v=l.msg.motion_ns+l.motion_Hz/F*t*1e9;
  if(p.moving&&l.id===1){
   const step=m.minutes*60/96,k=m.frame+Math.floor(t/step),u=t/step-Math.floor(t/step);
   const a=geo.rows[k],b=geo.rows[k+1],first=geo.rows[m.frame];
   const mix=(x,y)=>x+(y-x)*u;
   const cubic=(x,y,h,j)=>x+(y-x)*u*u*(3-2*u)+step*u*(1-u)*((1-u)*h-u*j);
   range=cubic(a.range_m,b.range_m,a.range_rate_m_s,b.range_rate_m_s);
   radius=mix(norm(a.satellite_m),norm(b.satellite_m));
   g=l.msg.gravity_ns+cubic(a.gravity_ns,b.gravity_ns,a.gravity_rate*1e9,b.gravity_rate*1e9)-first.gravity_ns;
   v=l.msg.motion_ns+cubic(a.motion_ns,b.motion_ns,a.motion_rate*1e9,b.motion_rate*1e9)-first.motion_ns;
  }else if(p.moving){
   const n=Math.sqrt(mu/radius**3);
   const d=l.msg.xyz.map((x,i)=>x*Math.cos(n*t)+l.velocity[i]*Math.sin(n*t)/n-geo.receiver[i]-geo.a.east[i]*geo.a.v*t);
   range=norm(d);
  }
  const sum=r+radius,path=2*mu/C**3*Math.log((sum+range)/(sum-range))*1e9;
  const grav=p.gravity?g:0,kin=p.motion?v:0,shapiro=p.path?path:0;
  const rel=shapiro-grav-kin;
  const delay=range*1e9/C+rel-m.tx;
  return {t,range_m:range,gravity_ns:grav,motion_ns:kin,path_ns:shapiro,rel_ns:rel,delay_ns:delay};
 }
 function plan(m,p){
  validate(m,p);
  const model={...m,count:Math.max(m.count,p.source),orbitFix:true,bias:0,group:0};
  const geo=M.geometry(model,true,true),links=geo.links.filter(l=>p.source?l.id===p.source:l.elevation_deg>=m.mask);
  if(!links.length)throw Error('No visible links. Lower the mask or choose a single PRN.');
  const minRange=Math.min(...links.map(l=>l.range_m)),channels=links.map(l=>{
   const points=Array.from({length:Math.round(p.seconds/dt)+4},(_,i)=>trajectory(model,p,geo,l,i*dt));
   for(let j=0;j<points.length;j++){
    const a=points[Math.max(0,j-1)],b=points[Math.min(points.length-1,j+1)];
    points[j].doppler_Hz=-(b.delay_ns-a.delay_ns)*1e-9*F/(b.t-a.t);
    points[j].rel_Hz=-(b.rel_ns-a.rel_ns)*1e-9*F/(b.t-a.t);
   }
   const msg={...l.msg,gravity_ns:points[0].gravity_ns,motion_ns:points[0].motion_ns};
   return {id:l.id,msg,points,elevation_deg:l.elevation_deg,weight:p.rangePower?minRange/l.range_m:1};
  });
  const rows=channels.filter(c=>c.msg.healthy).map(c=>{
   const u=c.msg.xyz.map((x,i)=>(x-geo.receiver[i])/c.points[0].range_m);
   const h=[-dot(u,geo.a.east),-dot(u,geo.a.north),-dot(u,geo.a.u),1];
   return {h,bias_m:c.points[0].rel_ns*C*1e-9,clean_m:0,raw_m:0,rr_m_s:0};
  });
  const fit=L.solve(rows),exposure=fit?{position_m:fit.position_m,clock_ns:fit.clock_ns,pdop:fit.pdop}:null;
  return {pass_s:geo.pass_s,channels,exposure,samples:Math.round((p.seconds+.06)*p.rate)};
 }
 function pack(m,p,tag,result=plan(m,p)){
  return {format:'afs-cable-1',tag,carrier:F,rate:p.rate,seconds:p.seconds,step:dt,samples:result.samples,model:m,options:p,
   channels:result.channels.map(c=>({
    id:c.id,weight:c.weight,delay_ns:c.points.map(x=>x.delay_ns),rel_ns:c.points.map(x=>x.rel_ns),
    frame:A.hex(A.frame(c.msg)),codes:A.codes(c.id).map(a=>A.hex(a.map(x=>+(x<0))))
   }))};
 }
 function receipt(run,v){
  const p=run.options;
  if(!v||v.format!=='afs-cable-receipt-1'||v.tag!==run.tag||v.rate!==p.rate||v.samples!==Math.round((p.seconds+.06)*p.rate)||
    !['rendered','driver-accepted','burst-acknowledged'].includes(v.outcome)||!Number.isFinite(Date.parse(v.utc)))throw Error('Choose a completed receipt for the current plan ID.');
  return {format:v.format,tag:v.tag,rate:v.rate,samples:v.samples,outcome:v.outcome,utc:new Date(v.utc).toISOString()};
 }
 function timing(run,v,result=plan(run.model,run.options)){
  const l=result.channels[0],p=run.options,n=p.seconds*50,finite=Number.isFinite;
  const bounded=x=>finite(x)&&Math.abs(x)<1e7;
  const full=v?.phase==='complete',ready=['measuring','complete'].includes(v?.phase);
  if(v?.format!=='afs-sync-1'||v.tag!==run.tag||v.rate!==p.rate||v.prn!==l.id||!finite(Date.parse(v.utc))||
    !['demo','hardware'].includes(v.mode)||!['waiting','preparing','aligning','calibrating','measuring','complete','stopped'].includes(v.phase)||
    !Array.isArray(v.probes)||v.probes.length>17||!v.probes.every(x=>x===null||bounded(x))||
    !Array.isArray(v.rows)||v.rows.length>n||(full&&(v.rows.length!==n||!v.rows.some(r=>r?.[2]!=null)))||
    !v.rows.every((r,i)=>Array.isArray(r)&&r.length===4&&finite(r[0])&&Math.abs(r[0]-(i+2)/50)<1e-6&&
      finite(r[1])&&Math.abs(r[1]-l.points[i+2].rel_ns)<.001&&(r[2]===null||bounded(r[2]))&&finite(r[3])&&r[3]>=0&&r[3]<=1)||
    ((ready||v.rows.length||v.offset_ns!=null)&&(!bounded(v.offset_ns)||!finite(v.scatter_ns)||v.scatter_ns<0||v.scatter_ns>=.4e9/p.rate||
      v.probes.filter(finite).length<14||Math.abs(v.offset_ns)>=252e9/p.rate))||
    [v.probe_ns,v.start_ns].some(t=>t!=null&&(v.mode!=='hardware'||!Number.isSafeInteger(t)||t<=0||t%1e9))||
    (v.reference!=null&&(v.mode!=='hardware'||v.reference!=='external-pps'))||
    (v.mode==='hardware'&&((ready&&(!Number.isSafeInteger(v.probe_ns)||!v.reference))||(v.rows.length&&(!Number.isSafeInteger(v.start_ns)||v.start_ns<=v.probe_ns)))))
     throw Error('Invalid timing report or different plan. Reopen the matching plan or study first.');
  const keys=['format','tag','rate','prn','mode','phase','reference','probes','rows','offset_ns','scatter_ns','probe_ns','start_ns'];
  const out={...Object.fromEntries(keys.filter(k=>v[k]!=null).map(k=>[k,v[k]])),utc:new Date(v.utc).toISOString()};
  if(v.validation!=null)out.validation=(node?require('./afs-validation'):AFSValidation).clean(v.validation,p);
  return out;
 }
 function check(run){
  if(run?.version!=='tx-1'||typeof run.tag!=='string'||!/^[a-f0-9]{16}$/.test(run.tag))throw Error('Invalid cable study.');
  validate(run.model,run.options);
  if(run.receipt)receipt(run,run.receipt);
  if(run.timing)timing(run,run.timing);
  if(run.stability!=null)(node?require('./afs-stability'):Stability).study(run.stability);
  if(run.survey!=null)(node?require('./grail-survey'):GrailSurvey).validate(run.survey);
  if(run.corrections!=null)(node?require('./afs-corrections'):AFSCorrections).validate(run.corrections);
  if(run.flight!=null)(node?require('./flight-lab'):FlightLab).validate(run.flight);
  if(run.corridor!=null)(node?require('./afs-corridor'):AFSCorridor).validate(run.corridor);
  if(run.mission!=null)(node?require('./afs-mission'):AFSMission).validate(run.mission);
  const p=run.pvt;
  if(p&&(!Number.isInteger(p.fixes)||p.fixes<1||![p.position_m,p.time_ns,p.bias_ns].every(Number.isFinite)))throw Error('Invalid receiver measurements.');
 }
 return {defaults,validate,plan,pack,receipt,timing,check};
})();
if(typeof module==='object')module.exports=AFSCable;
