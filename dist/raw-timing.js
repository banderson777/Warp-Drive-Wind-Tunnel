'use strict';
const RawTiming=(()=>{
 const edr='https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-2-edr-v1/grail_0001/',c=299792458;
 const ok=(v,t)=>{if(!v)throw Error(t);};
 const params={phaseClock:0,drift:1,lat:-89.5,lon:35,mask:5,count:24};
 function validate(p){
  const valid=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
  ok((p.phaseClock===undefined||[0,1].includes(p.phaseClock))&&[1,2].includes(p.drift)&&valid(p.lat,-90,90)&&valid(p.lon,-180,180)&&valid(p.mask,0,60)&&[12,24,36].includes(p.count),'Check drift model, surface coordinates, constellation and elevation mask.');
 }
 function files(day){
  return ['gnv1b_a','gnv1b_b','ltb00_x','clk1a_a','clk1a_b','s7300_a','s7300_b'].map(s=>s.slice(0,6)+day+'_'+s.at(-1)+'_04.'+(s.startsWith('s73')?'dat':'asc'));
 }
 function packets(name,bytes){
  // APID 73 SFDU records. Read only complete BlackJack S-band OBSD qfit frames.
  const b=new Uint8Array(bytes),d=new DataView(b.buffer),buf=new Uint8Array(76),v=new DataView(buf.buffer);
  const rows=[],prn=name.includes('_a_')?2:1;
  let expected=0,rejected=0,frames=0;
  for(let start=0;start<b.length;){
   ok(start+20<=b.length&&d.getUint32(start)===0x4e4a504c&&d.getUint32(start+12)===0,'Invalid NJPL frame in '+name);
   const end=start+20+d.getUint32(start+16);
   ok(end<=b.length&&end>=start+150,'Truncated SFDU in '+name);
   frames++;
   for(let i=start+150;i+12<end;i++){
    if(b[i]!==2||b[i+1]!==32||b[i+2]!==4||b[i+3]!==0||b[i+4]!==70)continue;
    expected++;
    let k=0,crc=0;
    for(let j=i+1;j<end&&k<76;j++){
     let z=b[j];
     if(z===2)break;
     if(z===16){
      if(++j>=end||![69,79].includes(b[j]))break;
      z=b[j]===69?16:2;
     }
     buf[k++]=z;crc^=z<<8;
     for(let m=0;m<8;m++)crc=((crc<<1)^(crc&32768?0x1021:0))&65535;
    }
    if(k!==76||crc||v.getUint32(4)!==0xbbbd0042||v.getUint32(8)!==0x4f425344||v.getUint32(12)!==0x71666974||
       buf[20]!==prn||buf[21]!==3||buf[23]!==10){rejected++;continue;}
    const tag=v.getUint32(16),snr=v.getInt16(25),phase=v.getFloat64(27),metres=v.getFloat64(35)*c/1e6;
    if(!(snr>0&&Number.isFinite(phase)&&Math.abs(metres)<1e8)||tag<=rows.at(-1)?.tag){rejected++;continue;}
    rows.push({tag,snr,phase,metres,channel:buf[24]});
   }
   start=end;
  }
  ok(rows.length>1,'No verified S-band samples in '+name);
  return {expected,rejected,rows,frames};
 }
 function parse(name,bytes){
  if(name.startsWith('s73'))return packets(name,bytes);
  const text=new TextDecoder().decode(bytes).trim();
  if(name.startsWith('ltb')){
   const rows=text.split(/\r?\n/).map(line=>line.trim().split(/\s+/).map(Number));
   ok(rows.length&&rows.every(a=>a.length===2&&a.every(Number.isSafeInteger)),'Invalid LGRS time biases.');
   return {rows,expected:rows.length,rejected:0};
  }
  const [header,body]=text.split('END OF HEADER'),id=name.split('_')[4].toUpperCase();
  const expected=Number(header.match(/NUMBER OF DATA RECORDS\s*:\s*(\d+)/)?.[1]);
  ok(body&&header.includes('JPL')&&header.toLowerCase().replaceAll('-','_').includes(name),'Invalid CLK1A header.');
  const lines=body.trim().split(/\r?\n/),rows=[];
  ok(lines.length===expected,'Truncated CLK1A file.');
  for(const line of lines){
   const f=line.trim().split(/\s+/);
   ok(f.length===12&&f[2]==='T'&&f[3]===id,'Invalid time correlation.');
   if(f[11]!=='00000000')continue;
   const t=+f[0]+f[1]/1e6,eps=+f[5];
   ok(Number.isFinite(t)&&Math.abs(eps)<200,'Invalid clock time.');
   rows.push({t:t+eps,eps});
  }
  ok(rows.length,'No clean CLK1A tags. Select a different day.');
  return {expected,rows,rejected:expected-rows.length};
 }
 function align(rows,clock,bias){
  let j=0,arc=0,prev;
  for(const r of rows){
   const u=r.tag+bias;
   while(j+1<clock.length&&clock[j+1].t<=u)j++;
   const a=clock[j],b=clock[j+1];
   const eps=b&&u>a.t?a.eps+(u-a.t)*(b.eps-a.eps)/(b.t-a.t):a.eps;
   r.t=u-eps;r.nearest=Math.min(Math.abs(u-a.t),b?Math.abs(u-b.t):Infinity);
   if(!prev||r.tag-prev.tag!==10||prev.channel!==r.channel||Math.abs(r.metres-prev.metres)>1000)arc++;
   r.arc=arc;prev=r;
  }
  let i=1;
  return t=>{
   while(i<rows.length&&rows[i].t<t)i++;
   const a=rows[i-1],b=rows[i];
   if(!b||t<a.t||a.arc!==b.arc||b.t-a.t>10.01||b.t<=a.t)return null;
   const q=(t-a.t)/(b.t-a.t);
   return {range:a.metres+q*(b.metres-a.metres),arc:a.arc,snr:Math.min(a.snr,b.snr),age:Math.max(a.nearest,b.nearest)};
  };
 }
 function match(list,products){
  const [,,biases,ca,cb,A,B]=products;
  const interval=biases.filter(a=>a[0]<=list.at(-1).t).at(-1),offset=interval?.[1];
  ok(offset,'No LGRS bias for this window.');
  const readA=align(A,ca,offset),readB=align(B,cb,offset);
  let hits=0;
  for(const s of list){
   if(s.t<interval[0])continue;
   const a=readA(s.t),b=readB(s.t);
   if(!a||!b)continue;
   // Remove leading nonreciprocity due to motion during the light time.
   let dot=0;
   for(let j=0;j<3;j++)dot+=(s.b[j]-s.a[j])*(s.a[j+3]+s.b[j+3]);
   const path=dot*5e14/(c*c);
   s.delta=(a.range-b.range)*5e8/c+path;s.clockArc=a.arc+'-'+b.arc;
   s.raw=[a.range,b.range,path,a.snr,b.snr,a.age,b.age];hits++;
  }
  ok(hits>=4,'Too few paired raw ranges. Select another interval.');
 }
 // Orthogonal projection on an arc-specific polynomial in elapsed time.
 function residual(group,order,key){
  const n=group.length,x=group.map((_,i)=>2*i/(n-1)-1),sq=x.reduce((s,v)=>s+v*v,0)/n;
  const y=group.map(r=>r[key]);
  for(const z of [x.map(()=>1),x,x.map(t=>t*t-sq)].slice(0,order+1)){
   const beta=z.reduce((s,v,i)=>s+v*y[i],0)/z.reduce((s,v)=>s+v*v,0);
   z.forEach((v,i)=>y[i]-=beta*v);
  }
  return y;
 }
 function estimate(rows,order){
  const groups=new Map();
  for(const r of rows)if(r.clock_arc!=null){
   if(!groups.has(r.clock_arc))groups.set(r.clock_arc,[]);
   groups.get(r.clock_arc).push(r);
  }
  let gg=0,gy=0,gk=0,kk=0,n=0;
  for(const group of groups.values()){
   if(group.length<order+4)continue;
   const [obs,g,k]=['observed_ab_ns','gravity_ab_ns','motion_ab_ns'].map(key=>residual(group,order,key));
   group.forEach((r,i)=>{
    const y=obs[i]-k[i];gg+=g[i]**2;gy+=g[i]*y;gk+=g[i]*k[i];kk+=k[i]**2;n++;
    Object.assign(r,{detrended_observed_ab_ns:obs[i],detrended_model_ab_ns:g[i]+k[i],gravity_signature_ns:g[i],
     kinetic_signature_ns:k[i],after_motion_ns:y,clock_residual_ns:y-g[i]});
   });
  }
  ok(n>=8&&gg>1e-18,'Insufficient continuous coverage or gravity variation to estimate a scale.');
  const scale=gy/gg;
  // Bartlett HAC sandwich, 10 minute lag within arcs. Conditional on modeled motion.
  let variance=0;
  for(const group of groups.values()){
   const z=group.filter(r=>r.gravity_signature_ns!=null).map(r=>r.gravity_signature_ns*(r.after_motion_ns-scale*r.gravity_signature_ns));
   z.forEach((x,i)=>{
    variance+=x*x;
    for(let j=1;j<=Math.min(i,10);j++)variance+=2*(1-j/11)*x*z[i-j];
   });
  }
  const se=Math.sqrt(Math.max(0,variance))/gg;
  // Fit a free kinematic coefficient as a separability diagnostic.
  let power=0,rhs=0,ky=0;
  for(const r of rows)if(r.gravity_signature_ns!=null){
   const u=r.gravity_signature_ns-(kk?gk/kk:0)*r.kinetic_signature_ns;
   r.independent_gravity_ns=u;power+=u*u;rhs+=u*r.after_motion_ns;ky+=r.kinetic_signature_ns*r.after_motion_ns;
  }
  const joint=kk&&power>gg*1e-14?rhs/power:null;
  let residualPower=0;
  for(const r of rows)if(r.gravity_signature_ns!=null){
   r.motion_projected_code_ns=r.after_motion_ns-(kk?ky/kk:0)*r.kinetic_signature_ns;
   residualPower+=r.motion_projected_code_ns**2;
  }
  return {projected_code_rms_ns:Math.sqrt(residualPower/n),joint_gravity_scale:joint,joint_motion_scale:joint==null?null:1+(ky-joint*gk)/kk,
   retained_percent:100*power/gg,independent_rms_ns:Math.sqrt(power/n),scale,hac_se:se,lag_samples:10,n,gravity_motion_correlation:kk?gk/Math.sqrt(gg*kk):null,
   ci95_approx:[scale-1.96*se,scale+1.96*se],signature_rms_ns:Math.sqrt(gg/n)};
 }
 function analyze(p,result,list,products,metrics){
  const {rows,summary}=result,L=typeof module==='object'?require('./lunar'):Lunar;
  const cfg={...L.defaults('nav'),height:0,lat:p.lat,lon:p.lon,count:p.count,mask:p.mask,ms:Date.parse(p.day)+p.hour*36e5};
  const origin=L.site(cfg);
  const names=['code_a_m','code_b_m','nonreciprocity_ns','snr_a','snr_b','clock_tag_age_a_s','clock_tag_age_b_s'];
  const derived=['motion_projected_code_ns','independent_gravity_ns','gravity_signature_ns','kinetic_signature_ns','after_motion_ns','pdop','afs_link_m','afs_position_m','afs_time_ns','before_position_m','after_position_m','before_time_ns','after_time_ns'];
  rows.forEach((r,i)=>{
   names.forEach((key,j)=>r[key]=list[i].raw?.[j]??null);
   derived.forEach(key=>r[key]=null);
   r.visible=0;r.link_a=null;r.link_b=null;
  });
  const fit=estimate(rows,p.drift);
  for(const r of rows){
   if(r.gravity_signature_ns==null)continue;
   const links=L.linksAt(cfg,origin,p.phaseClock?r.tdb_s-383832000:r.elapsed_s,()=>0).filter(l=>l.visible);
   r.visible=links.length;
   const solve=L.solve(links.map(l=>({...l,bias_m:(l.id===1?-.5:l.id===2?0.5:0)*c*1e-9})));
   if(!solve||!Number.isFinite(solve.pdop)||solve.pdop>100)continue;
   r.pdop=solve.pdop;
   r.link_a=links.some(l=>l.id===1);r.link_b=links.some(l=>l.id===2);
   // Keep physical transmitter IDs fixed as they rise or set.
   r.afs_link_m=r.gravity_ab_ns*c*5e-10;
   r.afs_position_m=solve.position_m*Math.abs(r.gravity_ab_ns);
   r.afs_time_ns=solve.clock_ns*r.gravity_ab_ns;
   r.before_position_m=solve.position_m*Math.abs(r.after_motion_ns);
   r.after_position_m=solve.position_m*Math.abs(r.clock_residual_ns);
   r.before_time_ns=solve.clock_ns*r.after_motion_ns;
   r.after_time_ns=solve.clock_ns*r.clock_residual_ns;
  }
  for(const key of ['clock_residual_ns','gravity_signature_ns','after_motion_ns','afs_position_m','afs_time_ns','before_position_m','after_position_m','before_time_ns','after_time_ns'])
   summary[key==='clock_residual_ns'?'clock_ns':key]=metrics(rows.map(r=>r[key]).filter(Number.isFinite));
  summary.affected_position_m=metrics(rows.filter(r=>r.link_a||r.link_b).map(r=>r.afs_position_m));
  fit.exposed_fixes=summary.affected_position_m.n;
  result.isolation=fit;
  result.raw=products.slice(5).map(series=>series.filter(r=>r.t>=list[0].t-11&&r.t<=list.at(-1).t+11));
  return {clocks:'Half difference of S-band pseudoranges / c plus leading nonreciprocity. CLK1A used for tag placement only. Polynomial removal per arc, kinetic model fixed. Approximate HAC interval excludes systematic errors.',
   tracking:'Level 0 S7300 OBSD qfit with CRC-16. LTB00 bias. No CLK1B or DEL1A clock solution. Raw arrays A then B with tag in LGRS seconds, t in TDB seconds, phase in cycles and nearest CLK1A distance in seconds.',
   navigation:(p.phaseClock?'Constellation phase referenced to TDB 383832000 s. ':'Constellation phase resets with window. ')+'Synthetic 4800 km nominal Walker geometry, inclination 78 degrees, 9% altitude spread. Split A minus B equally with opposite signs on transmitters 1 and 2. Other clocks ideal. Unweighted linear position and receiver clock solution. Only PDOP <= 100. No observed AFS.',
   telemetry:edr+'document/gpa_td_d_71987_reve.pdf',protocol:edr+'document/blackjackdlp.txt'};
 }
 return {params,edr,files,validate,parse,match,analyze,estimate};
})();
if(typeof module==='object')module.exports=RawTiming;
