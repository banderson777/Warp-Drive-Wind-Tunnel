'use strict';
const AnalogLab=(()=>{
  const g=9.80665,tau=2*Math.PI;
  const names={tray:'Uniform channel',ramp:'Depth transition',bottle:'Bottle resonator',rh:'Ordinary LC line',lh:'Left-handed LC line'};
  const kind=id=>['tray','ramp'].includes(id)?'water':id==='bottle'?'sound':'line';
  // 1 m channel. Prescribed background with constant discharge per unit width.
  function water(p){
    const q=p.flow/60000/(p.span/1000);
    function local(x){
      const h=(p.depth+(p.id==='ramp'?(p.end-p.depth)*x:0))/1000;
      const u=q/h,c=Math.sqrt(g*h);
      return {h,u,c,fr:u/c,minus:u-c,plus:u+c};
    }
    const mid=local(.5),criticalMm=1000*Math.cbrt(q*q/g);
    const root=p.id==='ramp'?(criticalMm-p.depth)/(p.end-p.depth):NaN;
    const horizonM=root>=0&&root<=1?root:null;
    const paths=[];
    for(const branch of ['minus','plus']){
      for(let i=1;i<=9;i++){
        const path=[i/10],dt=.5/200;
        for(let j=0;j<200;j++){
          const x=path[j],v=local(x)[branch];
          const next=x+dt*local(Math.max(0,Math.min(1,x+dt*v/2)))[branch];
          if(next<0||next>1)break;
          path.push(next);
        }
        paths.push({branch,path});
      }
    }
    return {mid,criticalMm,horizonM,paths,target:mid.minus,unit:'m/s'};
  }
  function bottle(p){
    const r=p.diameter/2000,length=p.neck/1000+p.correction*r;
    const f0=343/tau*Math.sqrt(Math.PI*r*r/(length*p.volume*1e-6));
    const response=f=>1/Math.hypot(1,p.quality*(f/f0-f0/f));
    return {length,f0,gain:response(p.tone),lag:Math.atan(p.quality*(p.tone/f0-f0/p.tone)),
      spectrum:Array.from({length:301},(_,i)=>response(10**(i/100))),
      target:f0,unit:'Hz'};
  }
  // exp(+iωt), one series impedance then one shunt admittance per cell.
  // Start at the resistive load, propagate voltage and current back to node 0.
  function line(p){
    const L=p.inductance*1e-6,C=p.capacitance*1e-9,omega=tau*p.freq*1000,lh=p.id==='lh';
    const x=lh?-1/(omega*C):omega*L,b=lh?-1/(omega*L):omega*C;
    let vr=1,vi=0,ir=1/p.load,ii=0;
    const volts=[[vr,vi]];
    for(let j=0;j<p.cells;j++){
      ir-=b*vi;ii+=b*vr;
      vr-=x*ii;vi+=x*ir;
      volts.unshift([vr,vi]);
    }
    const den=vr*vr+vi*vi;
    const nodes=volts.map(([a,b])=>[(a*vr+b*vi)/den,(b*vr-a*vi)/den]);
    const cosK=1-x*b/2;
    const edge=(lh ? .5 : 2)/(tau*Math.sqrt(L*C))/1000;
    const k=cosK < -1?null:(lh?-1:1)*Math.acos(cosK);
    const out=nodes.at(-1);
    return {nodes,edge,k,phase:Math.atan2(out[1],out[0])*360/tau,target:Math.hypot(...out),unit:'V/V'};
  }
  function evaluate(p){
    if(!Object.hasOwn(names,p.id))throw Error('Unknown experiment');
    return ({water,sound:bottle,line})[kind(p.id)](p);
  }
  function stats(values,target){
    if(!values.length)return null;
    const n=values.length,mean=values.reduce((s,x)=>s+x,0)/n;
    const sd=n>1?Math.sqrt(values.reduce((s,x)=>s+(x-mean)**2,0)/(n-1)):null;
    return {n,mean,sd,residual:mean-target};
  }
  return {names,kind,evaluate,stats};
})();
if(typeof module==='object')module.exports=AnalogLab;
