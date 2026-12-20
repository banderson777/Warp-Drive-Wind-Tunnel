'use strict';
const EHT=(()=>{
  const data=typeof module==='object'?require('./eht-data.js'):EHTData;
  const names={ring:'Blurred ring',gaussian:'Gaussian'};
  const limits={diameter:[20,70,.5],blur:[4,30,.5],flux:[.1,.55,.005]};
  const defaults={dataset:'5hi',model:'ring',diameter:42,blur:11,flux:.34};
  const radians=Math.PI/(180*3600*1e6);
  const cos=Array.from({length:64},(_,i)=>Math.cos(i*Math.PI*2/64));
  const angles=Array.from({length:192},(_,i)=>Math.cos(i*Math.PI*2/192));
  function check(p){
    if(!p||typeof p.dataset!=='string'||!Object.hasOwn(data.sets,p.dataset)||
       typeof p.model!=='string'||!Object.hasOwn(names,p.model))throw Error('Unknown EHT source or model.');
    for(const [key,[min,max,step]] of Object.entries(limits)){
      const v=p[key],n=(v-min)/step;
      if(!Number.isFinite(v)||v<min||v>max||Math.abs(n-Math.round(n))>1e-6)throw Error('Invalid EHT parameter.');
    }
  }
  function validate(s){
    if(!s||s.release!==data.ref||s.version!==1||!Array.isArray(s.panels)||s.panels.length!==2||
       !Number.isFinite(s.probe)||s.probe<1||s.probe>8.5||Math.abs(s.probe*100-Math.round(s.probe*100))>1e-6||
       typeof s.spatial!=='boolean'||!Number.isFinite(s.camera?.yaw)||!Number.isFinite(s.camera?.pitch)||Math.abs(s.camera.pitch)>1.5)
      throw Error('Incompatible EHT snapshot.');
    s.panels.forEach(check);
  }
  function model(p){
    check(p);
    const radius=p.diameter/2,sigma=p.blur/Math.sqrt(8*Math.log(2));
    const ring=p.model==='ring',variance=sigma*sigma+(ring?0:radius*radius/2);
    function visibility(q){
      const k=2*Math.PI*radians*q*1e9;
      let bessel=1;
      if(ring){
        bessel=0;
        for(const c of cos)bessel+=Math.cos(k*radius*c);
        bessel/=cos.length;
      }
      return p.flux*Math.abs(bessel)*Math.exp(-.5*variance*k*k);
    }
    // Surface brightness in Jy per square microarcsecond. Average a Gaussian around a circle.
    function brightness(r){
      let g=0;
      if(ring){
        for(const c of angles)g+=Math.exp(-(r*r+radius*radius-2*r*radius*c)/(2*variance));
        g/=angles.length;
      }else g=Math.exp(-r*r/(2*variance));
      return p.flux*g/(2*Math.PI*variance);
    }
    return {brightness,visibility,firstNull:ring?2.404825557696/(Math.PI*p.diameter*radians*1e9):null};
  }
  function solve(p){
    const m=model(p),set=data.sets[p.dataset];
    const bins=set.radial.map(([q,observed,q1,q3,count])=>{
      const predicted=m.visibility(q);
      return {q,observed,q1,q3,count,predicted,residual:observed-predicted};
    });
    const rms=Math.sqrt(bins.reduce((sum,b)=>sum+b.residual**2,0)/bins.length);
    return {p,set,bins,rms,...m};
  }
  function nearest(bins,q){
    return bins.reduce((a,b)=>Math.abs(a.q-q)<=Math.abs(b.q-q)?a:b);
  }
  function scores(panels){
    return Object.entries(data.sets).map(([dataset,set])=>({
      dataset,count:set.kept,source:set.file,rmsJy:panels.map(p=>solve({...p,dataset}).rms)
    }));
  }
  function report(snapshot){
    validate(snapshot);
    return {format:'eht-m87-comparison-v1',snapshot,crossCheck:scores(snapshot.panels),units:'q,u,v in Glambda, amplitudes in Jy, angles in microarcseconds',
      method:'2019-D01-01, q >= 1, radial width 0.2, uv cells 0.25. Residual = median amplitude minus model at median q. Equal bin weights.',
      results:snapshot.panels.map(p=>{
        const {set,bins,rms,firstNull}=solve(p);
        return {source:set.file,blob:set.sha,mjd:set.mjd,ghz:set.ghz,total:set.total,kept:set.kept,bins,rms,firstNull,
          cells:set.uv.map(([u,v,amplitude,count])=>({u,v,amplitude,count}))};
      })};
  }
  return {data,names,limits,defaults,check,validate,model,solve,nearest,scores,report};
})();
if(typeof module==='object')module.exports=EHT;
