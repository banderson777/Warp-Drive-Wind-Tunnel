'use strict';
const Strain=(()=>{
  const sets=typeof module==='object'?require('./strain-data.js'):StrainData;
  const fs=1024,zero=896,revision='gwosc-150914-170814-o3gk-v1';
  const names={H1:'LIGO Hanford',L1:'LIGO Livingston',V1:'Virgo',K1:'KAGRA'};
  const label=id=>names[sets[id].detector]+' · '+(sets[id].event==='O3GK'?'O3GK background':sets[id].event);
  const defaults=()=>({revision,ids:['GW150914-H1','GW150914-L1'],channel:'white',length:512,
    window:64,probe:0,spatial:false,yaw:.52,pitch:.60});
  function validate(s){
    if(s?.revision!==revision||!Array.isArray(s.ids)||s.ids.length!==2||
       !s.ids.every(id=>typeof id==='string'&&Object.hasOwn(sets,id))||
       !['white','strain'].includes(s.channel)||![256,512,1024].includes(s.length)||
       ![64,128].includes(s.window)||typeof s.spatial!=='boolean'||
       !Number.isFinite(s.yaw)||Math.abs(s.yaw)>2*Math.PI||!Number.isFinite(s.pitch)||s.pitch<.1||s.pitch>1.5||
       !Number.isInteger(s.probe)||s.probe<-.75*s.length||s.probe>=s.length/4)throw Error('Invalid GWOSC analysis');
  }
  const cache=new Map();
  function samples(id,key){
    const tag=id+key;
    if(!cache.has(tag)){
      const bytes=Uint8Array.from(atob(sets[id][key]),c=>c.charCodeAt(0));
      const view=new DataView(bytes.buffer);
      cache.set(tag,Float64Array.from({length:bytes.length/4},(_,i)=>view.getFloat32(i*4,true)));
    }
    return cache.get(tag);
  }
  // One-sided sinusoidal amplitude with coherent gain correction.
  function spectrum(x,center,n){
    const a=x.slice(center-n/2,center+n/2);
    let gain=0;
    for(let j=0;j<n;j++){
      const w=.5-.5*Math.cos(2*Math.PI*j/n);a[j]*=w;gain+=w;
    }
    const bins=[];
    for(let k=Math.ceil(35*n/fs);k<=400*n/fs;k++){
      let re=0,im=0;
      for(let j=0;j<n;j++){
        const phase=2*Math.PI*j*k/n;
        re+=a[j]*Math.cos(phase);im-=a[j]*Math.sin(phase);
      }
      bins.push({hz:k*fs/n,amplitude:2*Math.hypot(re,im)/gain});
    }
    return bins;
  }
  function analyze(id,s){
    const x=samples(id,s.channel),source=sets[id],start=-.75*s.length;
    const trace=Array.from(x.slice(zero+start,zero+start+s.length));
    let sum=0,peak=0,peakSample=0,max=0;
    trace.forEach((v,i)=>{
      sum+=v*v;
      if(Math.abs(v)>peak){peak=Math.abs(v);peakSample=start+i;}
    });
    const frames=[];
    for(let i=start;i<start+s.length;i+=8){
      const bins=spectrum(x,zero+i,s.window);
      max=Math.max(max,...bins.map(b=>b.amplitude));
      frames.push({sample:i,bins});
    }
    const {white,strain,...meta}=source;
    return {id,meta,start,trace,peak,peakSample,rms:Math.sqrt(sum/trace.length),frames,max};
  }
  function probe(id,s){
    const x=samples(id,s.channel),bins=spectrum(x,zero+s.probe,s.window);
    return {sample:s.probe,value:x[zero+s.probe],
      strongest:bins.reduce((a,b)=>a.amplitude>b.amplitude?a:b)};
  }
  // Pearson r(A[t], B[t+lag]) on a fixed interval, with guard samples from B.
  function correlate(a,b,start,length){
    let best={r:0,lag:0};
    for(let lag=-30;lag<=30;lag++){
      let x=0,y=0,xx=0,yy=0,xy=0;
      for(let i=start;i<start+length;i++){
        const u=a[i],v=b[i+lag];
        x+=u;y+=v;xx+=u*u;yy+=v*v;xy+=u*v;
      }
      const r=(xy-x*y/length)/Math.sqrt((xx-x*x/length)*(yy-y*y/length));
      if(Math.abs(r)>Math.abs(best.r))best={r:Math.max(-1,Math.min(1,r)),lag};
    }
    return best;
  }
  function compare(s){
    validate(s);
    const [a,b]=s.ids.map(id=>sets[id]);
    if(a.event!==b.event||a.detector===b.detector)return null;
    return correlate(...s.ids.map(id=>samples(id,s.channel)),zero-.75*s.length,s.length);
  }
  const ms=i=>1000*i/fs;
  function report(s){
    validate(s);
    return {format:'gwosc-comparison-v1',snapshot:s,rateHz:fs,sourceRateHz:4096,
      credit:'GWOSC / LIGO, Virgo, KAGRA · CC BY 4.0 · filtered and resampled excerpts',
      units:s.channel==='white'?'off-source standard deviation':'dimensionless strain',
      method:'GPS = start + center/4096 + sample/1024. Hann STFT, single-sided amplitude. Positive lag shifts B sampling later. Exploratory only.',
      correlation:compare(s),panels:s.ids.map(id=>({...analyze(id,s),probe:probe(id,s)}))};
  }
  return {sets,names,fs,ms,label,defaults,validate,samples,spectrum,analyze,probe,correlate,compare,report};
})();
if(typeof module==='object')module.exports=Strain;
