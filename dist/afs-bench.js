'use strict';
const AFSBench=(()=>{
 const node=typeof module==='object',A=node?require('./afs-codec'):AFSCodec,M=node?require('./afs-rf'):AFSRF;
 const F=2492028000,N=32768,tau=2*Math.PI,db=x=>10*Math.log10(Math.max(x,1e-20));
 const formats={cf32_le:8,ci16_le:4,ci8:2,cu8:2,cf32_be:8,ci16_be:4};
 const defaults={format:'cf32_le',rate:20460000,center:F,prn:1,hint:0,span:2000,offset:0,duration:40,cal:0,swap:false};
 const limits={rate:[1e6,80e6],center:[F-40e6,F+40e6],prn:[1,8,1],hint:[-1e6,1e6],span:[0,20000,1],offset:[0,1e12,1],duration:[2,24000,1],cal:[-1e6,1e6]};
 function validate(s){
  if(!s||!Object.hasOwn(formats,s.format)||typeof s.swap!=='boolean')throw Error('Unsupported I/Q format.');
  for(const [k,[lo,hi,int]] of Object.entries(limits)){
   if(!Number.isFinite(s[k])||s[k]<lo||s[k]>hi||int&&!Number.isInteger(s[k]))throw Error('Check '+k+' range ('+lo+' to '+hi+').');
  }
  if(Math.abs(F-s.center+s.hint)+s.span>=s.rate/2)throw Error('AFS search outside sampled band. Check tuning and sample rate.');
 }
 function metadata(m){
  const g=m?.global,c=m?.captures;
  if(!g||!Array.isArray(c)||c.length!==1||c[0]['core:sample_start']!==0||g['core:offset']||g['core:trailing_bytes']||c[0]['core:header_bytes']||(g['core:num_channels']??1)!==1)throw Error('Choose one contiguous, single-channel SigMF recording without headers or offsets.');
  const v={format:g['core:datatype'],rate:g['core:sample_rate'],center:c[0]['core:frequency']};
  validate({...defaults,...v});return v;
 }
 async function waveHeader(blob){
  const d=new DataView(await blob.slice(0,Math.min(blob.size,1048576)).arrayBuffer());
  const tag=i=>String.fromCharCode(...new Uint8Array(d.buffer,i,4));
  if(d.byteLength<44||tag(0)!=='RIFF'||tag(8)!=='WAVE')throw Error('Expected little-endian stereo I/Q WAV.');
  let rate,format;
  for(let i=12;i+8<=d.byteLength;){
   const n=d.getUint32(i+4,true);
   if(tag(i)==='fmt '&&n>=16&&i+24<=d.byteLength){
    const type=d.getUint16(i+8,true),bits=d.getUint16(i+22,true);rate=d.getUint32(i+12,true);
    if(d.getUint16(i+10,true)!==2)throw Error('WAV must have I and Q channels.');
    format=type===1&&bits===16?'ci16_le':type===3&&bits===32?'cf32_le':type===1&&bits===8?'cu8':null;
   }
   if(tag(i)==='data'&&format&&i+8+n<=blob.size)return {format,rate,data:blob.slice(i+8,i+8+n)};
   i+=8+n+n%2;
  }
  throw Error('WAV requires stereo PCM8, PCM16 or float32 and a valid data chunk.');
 }
 function csvIQ(src){
  const lines=src.trim().split(/\r?\n/),head=lines.shift().trim().toLowerCase();
  const skip=head==='sample,i,q'?1:0;
  if(!skip&&head!=='i,q')throw Error('Expected CSV header i,q or sample,i,q.');
  const a=new Float32Array(lines.length*2);
  lines.forEach((line,i)=>{
   const v=line.split(',');
   if(v.length!==2+skip||v.some(x=>!x.trim()||!Number.isFinite(+x))||skip&&+v[0]!==+lines[0].split(',')[0]+i)throw Error('Invalid or discontinuous CSV at row '+(i+2));
   a[2*i]=+v[skip];a[2*i+1]=+v[skip+1];
  });return a;
 }
 function unpack(buffer,s){
  const d=new DataView(buffer),width=formats[s.format]/2,le=s.format.endsWith('_le');
  if(buffer.byteLength%(2*width))throw Error('Incomplete I/Q pair.');
  const a=new Float32Array(buffer.byteLength/width);
  for(let j=0;j<a.length;j++){
   const i=j*width,v=width===4?d.getFloat32(i,le):width===2?d.getInt16(i,le)/32768:s.format==='ci8'?d.getInt8(i)/128:(d.getUint8(i)-127.5)/128;
   if(!Number.isFinite(v)||Math.abs(v)>1e10)throw Error('Invalid samples. Check format and byte order.');
   a[s.swap?(j^1):j]=v;
  }
  return a;
 }
 function fft(a,b,inverse=false){
  const n=a.length;
  for(let i=1,j=0;i<n;i++){
   let bit=n>>1;while(j&bit){j^=bit;bit>>=1;}j^=bit;
   if(j>i){let t=a[i];a[i]=a[j];a[j]=t;t=b[i];b[i]=b[j];b[j]=t;}
  }
  for(let m=1;m<n;m*=2)for(let j=0;j<m;j++){
   const c=Math.cos(Math.PI*j/m),s=(inverse?1:-1)*Math.sin(Math.PI*j/m);
   for(let i=j;i<n;i+=2*m){
    const x=c*a[i+m]-s*b[i+m],y=c*b[i+m]+s*a[i+m];
    a[i+m]=a[i]-x;b[i+m]=b[i]-y;a[i]+=x;b[i]+=y;
   }
  }
  if(inverse)for(let i=0;i<n;i++){a[i]/=n;b[i]/=n;}
 }
 function spectrum(a,s){
  const n=1024,x=new Float64Array(n),y=new Float64Array(n),p=new Float64Array(n);
  const blocks=Math.min(50,Math.floor(a.length/(2*n)));
  for(let k=0;k<blocks;k++){
   for(let i=0;i<n;i++){const t=2*(k*n+i),w=.5-.5*Math.cos(tau*i/n);x[i]=w*a[t];y[i]=w*a[t+1];}
   fft(x,y);for(let i=0;i<n;i++)p[(i+n/2)%n]+=x[i]**2+y[i]**2;
  }
  const peak=Math.max(...p);
  return {peak_Hz:s.center-F+(p.indexOf(peak)/n-.5)*s.rate,
    psd:Array.from({length:256},(_,i)=>[s.center-F+((i+.5)/256-.5)*s.rate,db((p[4*i]+p[4*i+1]+p[4*i+2]+p[4*i+3])/(4*blocks*n*.375*s.rate))])};
 }
 // Interpolate a native-rate stream to one 2 ms epoch. Tune before resampling.
 function resample(a,pos,s,hz,x,y){
  const step=s.rate/500/N,w=-tau*hz/s.rate,c=Math.cos(w),b=Math.sin(w);
  let co=Math.cos(w*pos),si=Math.sin(w*pos);
  for(let i=0;i<N;i++){
   const f=pos+i*step,j=Math.floor(f),t=f-j,k=Math.min(j+1,a.length/2-1);
   const p=a[2*j],q=a[2*j+1],r=a[2*k],v=a[2*k+1];
   const u=p*(1-t)+(c*r-b*v)*t,h=q*(1-t)+(c*v+b*r)*t;
   x[i]=co*u-si*h;y[i]=si*u+co*h;
   const next=Math.floor(pos+(i+1)*step)-j;
   if(next===1){const z=co*c-si*b;si=si*c+co*b;co=z;}
   else if(next){co=Math.cos(w*(j+next));si=Math.sin(w*(j+next));}
  }
 }
 function acquire(a,s,Q){
  const code=Q.slice(),zero=new Float64Array(N),X=new Float64Array(N),Y=X.slice(),u=X.slice(),v=X.slice();
  fft(code,zero);
  const best={ratio:0,lag:0,hz:s.hint};
  for(let shift=0;shift<=Math.min(s.span,250);shift+=250){
   resample(a,0,s,F-s.center+s.hint+shift,X,Y);fft(X,Y);
   for(let k=Math.ceil((-s.span-shift)/500);k<=Math.floor((s.span-shift)/500);k++){
    for(let i=0;i<N;i++){
     const j=(i+k+N)%N;
     u[i]=X[j]*code[i]+Y[j]*zero[i];v[i]=Y[j]*code[i]-X[j]*zero[i];
    }
    fft(u,v,true);
    let energy=0,high=0,lag=0;
    for(let i=0;i<N;i++){const power=u[i]**2+v[i]**2;energy+=power;if(power>high){high=power;lag=i;}}
    const ratio=high*N/(energy||1);
    if(ratio>best.ratio)Object.assign(best,{ratio,lag,hz:s.hint+shift+k*500});
   }
  }
  return best;
 }
 async function analyze(blob,s,progress=async()=>{}){
  validate(s);
  const stride=formats[s.format],count=Math.min(Math.round(s.rate*s.duration/1000),blob.size/stride-s.offset);
  if(blob.size%stride||count<1024)throw Error('Select at least 1,024 complete I/Q pairs at this offset.');
  const per=s.rate/500,nRead=Math.max(1,Math.floor(1e6/per));
  let epochs=Math.min(12000,Math.floor(count/per+1e-9));
  const read=async (start,n)=>unpack(await blob.slice((s.offset+start)*stride,(s.offset+start+n)*stride).arrayBuffer(),s);
  const [ic,qc]=A.codes(s.prn);
  const Q=Float64Array.from({length:N},(_,i)=>qc[Math.floor(i*10230/N)]);
  const I=Float64Array.from({length:N},(_,i)=>ic[Math.floor(i*2046/N)]);
  const x=new Float64Array(N),y=x.slice(),trace=[],soft=[];
  let clipped=0,energy=0,dcX=0,dcY=0,good=0,phase2=0,cnSum=0,acq,psd,lag=0,phi=null,drift=0,delaySum=0,deltas=0,dopSum=0;
  let startSample=0;
  if(epochs){
   const first=await read(0,Math.min(count,Math.ceil(per*4)+1));
   for(let i=0;i<Math.min(epochs,4);i++){
    const probe=acquire(first.subarray(2*Math.round(per*i)),s,Q);
    if(!acq||probe.ratio>acq.ratio)acq=probe;
    if(acq.ratio>80)break;
   }
   lag=acq.lag>N/2?acq.lag-N:acq.lag;
   if(epochs>1&&acq.ratio>=20&&Math.abs(lag)>N*.01){
    startSample=Math.round(per*acq.lag/N);
    lag-=startSample*N/per;if(lag< -N/2)lag+=N;
    epochs=Math.floor((count-startSample)/per);
   }
  }
  const total=epochs?Math.floor(per*epochs):count;
  for(let k=0;k<Math.max(epochs,1);k+=nRead){
   const n=epochs?Math.min(nRead,epochs-k):0,start=Math.floor(k*per);
   const end=n?Math.floor((k+n)*per):count;
   const a=await read(startSample+start,Math.min(count-startSample,end+2)-start);
   for(let j=0;j<2*(end-start);j+=2){
    const p=a[j],q=a[j+1];energy+=p*p+q*q;dcX+=p;dcY+=q;
    if(Math.max(Math.abs(p),Math.abs(q))>=.9999)clipped++;
   }
   if(k===0){
    psd=spectrum(a,s);
    
   }
   await progress(k,epochs);
   if(!acq||acq.ratio<20)continue;
   for(let j=0;j<n;j++){
    const idx=k+j,hz=F-s.center+acq.hz;
    resample(a,idx*per-start,s,hz,x,y);
    let leftX=0,leftY=0,iX=0,iY=0,qX=0,qY=0,ex=0,ey=0,lx=0,ly=0,pow=0;
    const shift=Math.round(lag),wrap=N-1;
    for(let i=0;i<N;i++){
     const t=(i-shift)&wrap,p=x[i],q=y[i];
     qX+=p*Q[t];qY+=q*Q[t];if(i===N/2-1){leftX=qX;leftY=qY;}ex+=p*Q[(t+1)&wrap];ey+=q*Q[(t+1)&wrap];
     lx+=p*Q[(t-1)&wrap];ly+=q*Q[(t-1)&wrap];iX+=p*I[t];iY+=q*I[t];pow+=p*p+q*q;
    }
    const prompt=Math.hypot(qX,qY),early=Math.hypot(ex,ey),late=Math.hypot(lx,ly);
    const ratio=prompt**2/(pow||1);
    const off=Math.max(-1,Math.min(1,(late-early)/Math.max(1e-15,2*(2*prompt-early-late))));
    const angle=Math.atan2(-qX,qY)-tau*(hz*start/s.rate%1);
    if(phi===null){
     drift=ratio>=20?2*Math.atan2(leftX*qY-leftY*qX,leftX*(qX-leftX)+leftY*(qY-leftY)):0;
     drift=Math.max(-1.57,Math.min(1.57,drift));phi=angle-drift;
    }
    const priorPhase=phi,pred=phi+drift,err=Math.atan2(Math.sin(2*(angle-pred)),Math.cos(2*(angle-pred)))/2;
    const strong=ratio>=5&&prompt>0;
    if(strong){
     phi=pred+.65*err;drift+=.15*err;lag=.55*lag+.45*(shift+off);
    }else phi=pred;
    const ok=strong&&Math.abs(err)<1.22;
    const v=ok?(iX*Math.cos(phi)+iY*Math.sin(phi))/Math.sqrt(pow||1):0;
    const delay=(shift+off)*2e6/N+startSample*1e9/s.rate-s.cal;
    if(ok){
     good++;phase2+=err**2;cnSum+=Math.max(0,ratio-1);delaySum+=delay;
     if(idx){dopSum+=phi-priorPhase;deltas++;}
    }
    const llr=Math.max(-24,Math.min(24,4*v));soft.push(llr);
    trace.push({time_s:idx/500,locked:ok,delay_ns:ok?delay:null,frequency_Hz:ok?acq.hz+drift*500/tau:null,
      prompt_ratio:ratio,phase_error_deg:strong?err*360/tau:null,soft:llr});
   }
  }
  const locked=!!epochs&&good>=.7*epochs,reason=!epochs?'Spectrum only':locked?'Tracking':!acq||acq.ratio<20?'No acquisition':'Tracking lost';
  const frame=locked&&soft.length>=6000?A.read(soft):null;
  return {samples:total,startSample,epochs,reason,locked,rate:s.rate,center:s.center,format:s.format,prn:s.prn,
   duration_ms:total/s.rate*1000,power_dB:db(energy/total),clip_pct:100*clipped/total,dc:Math.hypot(dcX,dcY)/total,
   ...psd,peak_ratio:acq?.ratio??null,coarse_Hz:acq?.hz??null,lock_pct:epochs?100*good/epochs:null,
   cn0_dBHz:locked?db(cnSum/good*1000):null,phase_deg:locked?Math.sqrt(phase2/good)*360/tau:null,
   delay_ns:locked?delaySum/good:null,frequency_Hz:locked?acq.hz+(deltas?dopSum/deltas*500/tau:0):null,
   frame,trace};
 }
 function pvt(text){
  const lines=text.trim().split(/\r?\n/);
  if(lines.shift()?.trim()!=='elapsed_s,east_m,north_m,up_m,time_error_ns'||!lines.length||lines.length>100000)throw Error('Use the receiver CSV template with 1–100,000 rows.');
  let prev=-1,position=0,clock=0,mean=0;
  for(const line of lines){
   const cols=line.split(',');
   if(cols.length!==5||cols.some(c=>!c.trim()||!Number.isFinite(+c)||Math.abs(+c)>1e14))throw Error('Receiver log must contain finite numeric observations.');
   const [t,e,n,u,d]=cols.map(Number);
   if(t<0||t<=prev)throw Error('Use increasing, nonnegative elapsed seconds.');
   prev=t;position+=e*e+n*n+u*u;clock+=d*d;mean+=d;
  }
  return {fixes:lines.length,position_m:Math.sqrt(position/lines.length),time_ns:Math.sqrt(clock/lines.length),bias_ns:mean/lines.length};
 }
 function compact(r){
  const {trace,...rest}=r;
  return {...rest,trace:trace.filter((_,i)=>i%Math.max(1,Math.ceil(trace.length/48))===0).map(({time_s,locked,frequency_Hz,delay_ns})=>({time_s,locked,frequency_Hz,delay_ns}))};
 }
 function checkReport(r){
  if(!r||r.version!=='bench-1'||typeof r.source!=='string'||r.source.length>80||JSON.stringify(r).length>115000)throw Error('Invalid bench report.');
  validate(r.settings);M.validate(r.model);
  if(Object.keys(r).some(k=>!['version','source','settings','model','created','input','reference','solution','pvt','hardware_ns'].includes(k))||
     Object.keys(r.settings).some(k=>!Object.hasOwn(defaults,k))||
     r.hardware_ns!=null&&!/^-?\d{1,24}$/.test(r.hardware_ns)||
     r.pvt&&(!Number.isInteger(r.pvt.fixes)||r.pvt.fixes<1||![r.pvt.position_m,r.pvt.time_ns,r.pvt.bias_ns].every(Number.isFinite))||
     r.solution&&![r.solution.time_error_ns,r.solution.position_m].every(Number.isFinite))throw Error('Invalid measurement data.');
  for(const item of [r.input,r.reference]){
   if(!item||!Number.isInteger(item.epochs)||item.epochs<0||item.epochs>12000||item.prn!==r.settings.prn||
      !Number.isFinite(item.duration_ms)||typeof item.locked!=='boolean'||!Number.isFinite(item.rate)||!Number.isFinite(item.center)||
      Object.entries(item).some(([k,v])=>!['reason','format','locked','psd','trace','frame'].includes(k)&&v!==null&&!Number.isFinite(v)))throw Error('Invalid receiver values.');
   if(!Array.isArray(item.psd)||item.psd.length!==256||item.psd.some(t=>!Array.isArray(t)||t.length!==2||!t.every(Number.isFinite))||
     !Array.isArray(item.trace)||item.trace.length>48||item.trace.some(t=>!t||!Number.isFinite(t.time_s))||typeof item.reason!=='string')throw Error('Invalid bench series.');
   if(item.frame&&(!Array.isArray(item.frame.blocks)||item.frame.blocks.some(b=>!Array.isArray(b?.bits)||b.bits.length>1200||b.bits.some(x=>x!==0&&x!==1))))throw Error('Invalid decoded blocks.');
  }
 }
 async function reference(model,id,epochs){
  const z=await M.stimulus(model,id,epochs);
  return new Blob([z.wave],{type:'application/octet-stream'});
 }
 async function compare({blob,settings,model,source,synthetic},progress){
  validate(settings);M.validate(model);
  const n=Math.max(1,Math.min(50,Math.floor(settings.duration/2)));
  const ref=await reference(model,settings.prn,n);
  const cfg={...defaults,prn:settings.prn,duration:2*n,span:settings.span};
  const referenceResult=await analyze(ref,cfg);
  if(synthetic){
   const perturbed={...model,lo:Math.min(240,model.lo+75),loss:Math.min(80,model.loss+6),seed:model.seed%999999+1};
   blob=await reference(perturbed,settings.prn,n);settings=cfg;
  }
  const input=await analyze(blob,settings,progress);
  const sim=await M.run({...model,full:false,pair:false});
  return {report:{version:'bench-1',source,settings,model,created:new Date().toISOString(),input:compact(input),
     reference:compact(referenceResult),solution:sim.selected,pvt:null},trace:input.trace,blob:synthetic?blob:null,ref};
 }
 return {fft,defaults,formats,validate,metadata,waveHeader,csvIQ,pvt,analyze,reference,compare,checkReport,unpack};
})();
if(typeof module==='object')module.exports=AFSBench;
