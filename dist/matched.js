'use strict';
const Matched=(()=>{
  const node=typeof module==='object';
  const data=node?require('./filter-data.js'):FilterData;
  const G=node?require('./strain.js'):Strain;
  const W=node?require('./waves.js'):WaveLab;
  const names={nr:'SXS:BBH:0305',fall:'Bubble collapse',rise:'Bubble formation',cycle:'Bubble cycle'};
  const masses=[50,55,60,65,70,74.6,80,85,90];
  const value=(family,i)=>family==='nr'?masses[i]:80+i*30;
  const unit=family=>family==='nr'?'M☉':'Hz';
  const label=(family,i)=>names[family]+' · '+value(family,i)+' '+unit(family);
  const revision='gwosc-sxs0305-mf-v1',fs=1024,N=2048,lo=70,count=731,df=.5,half=192;
  const panel=(id='GW150914-H1')=>({id,input:'reference',family:'nr',index:5,
    signal:'fall',shape:3,strength:12,at:0});
  const defaults=()=>({revision,panels:[panel(),panel('GW150914-L1')],spatial:false,yaw:.54,pitch:.64,probe:0});
  const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  const known=(map,k)=>typeof k==='string'&&Object.hasOwn(map,k);
  function validate(s){
    if(s?.revision!==revision||!Array.isArray(s.panels)||s.panels.length!==2||
      typeof s.spatial!=='boolean'||!Number.isFinite(s.yaw)||Math.abs(s.yaw)>2*Math.PI||
      !Number.isFinite(s.pitch)||s.pitch<.12||s.pitch>1.5||!integer(s.probe,-half,half))
      throw Error('Incompatible filter settings');
    for(const p of s.panels){
      if(!known(data.sets,p?.id)||!['reference','noise','inject'].includes(p.input)||
        !known(names,p.family)||!known(names,p.signal)||!integer(p.index,0,8)||!integer(p.shape,0,8)||
        !integer(p.at,-128,128)||!integer(p.strength,0,30))throw Error('Invalid filter panel');
    }
  }
  function decode(b64){
    const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const view=new DataView(bytes.buffer);
    return Float64Array.from({length:bytes.length/4},(_,i)=>view.getFloat32(i*4,true));
  }
  // Interleaved complex FFT. Both directions are unnormalized sums.
  function fft(a,sign){
    const n=a.length/2;
    for(let i=1,j=0;i<n;i++){
      let bit=n>>1;
      while(j&bit){j^=bit;bit>>=1;}
      j^=bit;
      if(j>i)for(let k=0;k<2;k++){
        const v=a[2*i+k];a[2*i+k]=a[2*j+k];a[2*j+k]=v;
      }
    }
    for(let size=2;size<=n;size*=2){
      const step=sign*2*Math.PI/size,dc=Math.cos(step),ds=Math.sin(step);
      for(let start=0;start<2*n;start+=2*size){
        let c=1,s=0;
        for(let i=start;i<start+size;i+=2){
          const j=i+size,re=a[j]*c-a[j+1]*s,im=a[j]*s+a[j+1]*c;
          a[j]=a[i]-re;a[j+1]=a[i+1]-im;a[i]+=re;a[i+1]+=im;
          const next=c*dc-s*ds;s=s*dc+c*ds;c=next;
        }
      }
    }
    return a;
  }
  const nr=decode(data.nr.h),templates=new Map();
  function template(family,index){
    const key=family+index;
    if(templates.has(key))return templates.get(key);
    const rate=4096,n=rate*2,a=new Float64Array(2*n),param=value(family,index);
    const p={id:family,tail:.35,radius:1,amplitude:1};
    for(let i=-rate;i<rate;i++){
      const t=i/rate;
      let v=0;
      if(family==='nr'){
        const x=(t*74.6/param-data.nr.start)*rate,j=Math.floor(x);
        if(j>=0&&j+1<nr.length){
          const taper=.5-.5*Math.cos(Math.PI*Math.min(1,x/256,(nr.length-1-x)/32));
          v=(nr[j]+(x-j)*(nr[j+1]-nr[j]))*taper;
        }
      }else if(i>=0){
        const u=t*param;
        // Same illustrative plus polarization as the synthetic wave laboratory.
        if(u<36)v=W.wave(p,u).plus*(.5+.5*Math.cos(Math.PI*Math.max(0,(u-30)/6)));
      }
      a[2*((i+n)%n)]=v/rate;
    }
    const band=fft(a,-1).slice(2*lo,2*(lo+count));
    templates.set(key,band);return band;
  }
  function whiten(raw,asd){
    return raw.map((v,i)=>v/asd[i>>1]);
  }
  function normalized(raw,asd){
    const h=whiten(raw,asd);
    const norm=Math.sqrt(4*df*h.reduce((sum,v)=>sum+v*v,0));
    if(!(norm>0&&Number.isFinite(norm)))throw Error('Invalid template norm');
    return h.map(v=>v/norm);
  }
  function shift(h,sample,re,im=0){
    const out=new Float64Array(h.length);
    for(let i=0;i<h.length;i+=2){
      const phi=-2*Math.PI*(lo+i/2)*sample/N,c=Math.cos(phi),s=Math.sin(phi);
      const x=h[i]*re-h[i+1]*im,y=h[i]*im+h[i+1]*re;
      out[i]=c*x-s*y;out[i+1]=c*y+s*x;
    }
    return out;
  }
  // Phase-maximized normalized overlap at the known injection time, without detector noise.
  function overlap(a,b){
    let re=0,im=0;
    for(let i=0;i<a.length;i+=2){
      re+=a[i]*b[i]+a[i+1]*b[i+1];
      im+=a[i+1]*b[i]-a[i]*b[i+1];
    }
    return Math.min(1,4*df*Math.hypot(re,im));
  }
  // Zero padding retains the physical frequency bins and refines the lag grid.
  function complexSeries(d,h,oversample=1){
    const z=new Float64Array(2*N*oversample);
    for(let i=0;i<d.length;i+=2){
      const j=i+2*lo;
      z[j]=4*df*(d[i]*h[i]+d[i+1]*h[i+1]);
      z[j+1]=4*df*(d[i+1]*h[i]-d[i]*h[i+1]);
    }
    return fft(z,1);
  }
  function filter(d,h){
    const z=complexSeries(d,h);
    let peak={rho:-1};
    const scores=[];
    for(let sample=-half;sample<=half;sample++){
      const j=2*((N+sample)%N),re=z[j],im=z[j+1],rho=Math.hypot(re,im);
      scores.push(rho);
      if(rho>peak.rho)peak={rho,sample,re,im};
    }
    return {peak,scores};
  }
  function trace(x){
    const a=new Float64Array(2*N);a.set(x,2*lo);fft(a,1);
    return Array.from({length:2*half+1},(_,i)=>2*df*a[2*((i+N-half)%N)]/Math.sqrt(count*df));
  }
  function solve(p){
    const record=data.sets[p.id],asd=decode(record.asd),inject=p.input==='inject';
    const noise=whiten(decode(p.input==='reference'?record.reference:record.noise),asd);
    const signal=inject?normalized(template(p.signal,p.shape),asd):null;
    const addition=inject?shift(signal,p.at,p.strength):null;
    const d=inject?noise.map((x,i)=>x+addition[i]):noise;
    let selected,best;
    const bank=Array.from({length:9},(_,index)=>{
      const h=normalized(template(p.family,index),asd);
      if(index===p.index)selected=h;
      const row={index,parameter:value(p.family,index),...filter(d,h)};
      if(!best||row.peak.rho>best.rho)best={index,...row.peak};
      return row;
    });
    const {peak}=bank[p.index];
    const fit=shift(selected,peak.sample,peak.re,peak.im);
    const {event,detector,start,center,url,md5}=G.sets[p.id];
    const origin=start+center/4096-(p.input==='reference'?0:8);
    const baseline=inject?filter(noise,selected):null;
    return {origin,event,detector,url,md5,bank,best,peak,trace:trace(d),fit:trace(fit),
      injected:inject?trace(addition):null,baseline,
      recovery:inject?{target:p.strength,at:p.at,overlap:overlap(signal,selected),rhoAt:bank[p.index].scores[half+p.at],
        noiseAt:baseline.scores[half+p.at],errorSamples:p.strength?peak.sample-p.at:null}:null};
  }
  function report(s){
    validate(s);
    return {format:revision,snapshot:s,rateHz:fs,firstSample:-half,dfHz:df,bandHz:[35,400],
      credit:'GWOSC / LIGO, Virgo, KAGRA and SXS:BBH:0305 via GWOSC · CC BY 4.0',
      source:data.nr.url,sha256:data.nr.sha256,
      method:'Whitened traces in nominal noise sigma. Two-phase |rho| on selected PSD. Bubble signals are synthetic. No significance estimates.',
      results:s.panels.map(solve)};
  }
  return {names,fs,half,label,value,unit,defaults,validate,solve,report,template,filter,normalized,decode,shift,complexSeries,whiten};
})();
if(typeof module==='object')module.exports=Matched;
