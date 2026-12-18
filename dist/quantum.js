'use strict';
const QuantumLab=(()=>{
  const physics=typeof module==='object'?require('./physics.js'):Warp;
  const c=299792458,hbar=6.62607015e-34/(2*Math.PI),G=6.67430e-11;
  const plateK=Math.PI**2*hbar*c/720;
  const names={plates:'Conducting plates',mixed:'Mixed plates',vacuum:'Minkowski vacuum',pulse:'Negative pulse',pair:'Compensated pulse',alcubierre:'Alcubierre wall',natario:'Natário wall'};
  const kind=id=>['alcubierre','natario'].includes(id)?'wall':['pulse','pair'].includes(id)?'pulse':'plate';
  function plate(p){
    const gap=p.gapNm*1e-9,area=p.areaCm2*1e-4;
    const rho=(p.id==='vacuum'?0:p.id==='mixed' ? .875 : -1)*plateK/gap**4;
    return {rho,pressure:3*rho,parallel:-rho,energy:rho*area*gap,force:3*rho*area};
  }
  // f = exp(−(t−center)²/s²)/(√π s). Positive magnitude of the lower bound.
  const bound=sFs=>3*hbar/(64*Math.PI**2*c**3*(sFs*1e-15)**4);
  // Both coordinates in units of the pulse width. Convolution is analytic.
  function sample(p,center,s){
    const width=Math.hypot(1,s),kernel=x=>Math.exp(-((x/width)**2))/width;
    if(p.id==='pulse')return -p.depth*kernel(center);
    const side=p.repayment/2;
    return p.depth*(-kernel(center)+side*(kernel(center-p.delay)+kernel(center+p.delay)));
  }
  function pulse(p){
    const grid=[];
    let worst=0,where=null;
    for(let j=0;j<=60;j++){
      const s=10**(-1+3*j/60),limit=bound(p.widthFs*s);
      const row=[];
      for(let i=0;i<=80;i++){
        const center=(i-40)/10,avg=sample(p,center,s);
        const ratio=Math.max(0,-avg/limit);
        if(ratio>worst){worst=ratio;where={centerFs:center*p.widthFs,sFs:s*p.widthFs};}
        row.push(ratio);
      }
      grid.push(row);
    }
    const avg=sample(p,p.center,p.window),limit=bound(p.window*p.widthFs);
    return {grid,worst,where,avg,limit,ratio:Math.max(0,-avg/limit),rho:sample(p,0,0),
      timeIntegral:p.depth*p.widthFs*1e-15*Math.sqrt(Math.PI)*((p.id==='pair'?p.repayment:0)-1)};
  }
  // Dimensionless R=1, convert G=c=1 density and volume to SI after quadrature.
  function wall(p,n=320){
    const s={model:p.id,radius:1,width:p.width,speed:p.speed};
    const scale=c**4/(G*p.radiusM**2),edge=1+8*p.width;
    const at=(r,mu)=>physics.field(r*mu,r*Math.sqrt(Math.max(0,1-mu*mu)),s).rho*scale;
    // Gauss-Legendre quadrature over cos θ on [0,1] with reflection symmetry.
    const nodes=[.069431844202974,.330009478207572,.669990521792428,.930568155797026];
    const weights=[.173927422568727,.326072577431273,.326072577431273,.173927422568727];
    let energy=0,rho=0,peakR=1,peakMu=0;
    for(let i=0;i<n;i++){
      const r=(i+.5)*edge/n;
      for(let k=0;k<4;k++)energy+=weights[k]*at(r,nodes[k])*r*r;
      for(let k=0;k<=12;k++){
        const value=at(r,k/12);
        if(value<rho){rho=value;peakR=r;peakMu=k/12;}
      }
    }
    energy*=4*Math.PI*p.radiusM**3*edge/n;
    return {rho,energy,peakR,peakMu,edge,at,equalGap:rho<0?(plateK/-rho)**.25:null};
  }
  function evaluate(p){
    if(!Object.hasOwn(names,p.id))throw Error('Unknown comparison.');
    return kind(p.id)==='wall'?wall(p):kind(p.id)==='pulse'?pulse(p):plate(p);
  }
  return {names,kind,plate,bound,sample,pulse,wall,evaluate,c,G,hbar};
})();
if(typeof module==='object')module.exports=QuantumLab;
