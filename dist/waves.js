'use strict';
const WaveLab=(()=>{
  const T=typeof module==='object'?require('./tensor.js'):TensorLab;
  const cases=typeof module==='object'?require('./metrics.js'):MetricCases;
  const names={rise:'Bubble formation',fall:'Bubble collapse',cycle:'Formation → collapse',plus:'Plus polarization',cross:'Cross polarization',circle:'Circular polarization',memory:'Memory step',flat:'No wave'};
  const unit=1e6/299792.458; // microseconds per km/c
  const start=-2,end=24,count=1024,step=(end-start)/count;
  const smooth=x=>x<=0?0:x>=1?1:x*x*x*(10+x*(-15+6*x));
  const bubble=id=>['rise','fall','cycle'].includes(id);
  function envelope(id,t){
    if(id==='rise')return smooth(t/2);
    if(id==='fall')return 1-smooth(t/2);
    if(id==='cycle')return smooth(t/2)*(1-smooth((t-4)/2));
    return null;
  }
  // A prescribed quadrupole ramp and an independent, illustrative transient.
  function rise(t){
    const u=t/2;
    return u>0&&u<1?6*Math.sqrt(3)*u*(1-u)*(1-2*u):0;
  }
  function burst(t,tail){
    if(t<=0)return 0;
    const phase=2*Math.PI*t;
    return smooth(t/.35)*(Math.exp(-t/2.5)*Math.sin(phase)+
      tail*smooth((t-1)/2)*Math.exp(-t/6)*Math.sin(phase/4));
  }
  // Time and propagation distance expressed in km, c = 1.
  function wave(p,time,z=0){
    const t=(time-z)/p.radius,phase=2*Math.PI*t;
    let plus=0,cross=0;
    switch(p.id){
      case 'rise':plus=rise(t);break;
      case 'fall':plus=burst(t,p.tail);break;
      case 'cycle':plus=rise(t)+burst(t-4,p.tail);break;
      case 'plus':plus=Math.cos(phase);break;
      case 'cross':cross=Math.cos(phase);break;
      case 'circle':plus=Math.cos(phase);cross=Math.sin(phase);break;
      case 'memory':plus=smooth(t/2);break;
      case 'flat':break;
      default:throw Error('Unknown wave model');
    }
    return {plus:p.amplitude*plus,cross:p.amplitude*cross};
  }
  function project({plus,cross},angle){
    return plus*Math.cos(2*angle)+cross*Math.sin(2*angle);
  }
  function deform(x,y,{plus,cross},gain){
    return [x+gain*(x*plus+y*cross)/2,y+gain*(x*cross-y*plus)/2];
  }
  // Eulerian density on flat spatial slices in coordinates centered on the bubble.
  function density(p,fraction,x,y,z){
    const r=Math.hypot(x,y,z),width=.5*p.radius,u=(r-p.radius)/width+.5;
    if(u<=0||u>=1)return 0;
    const gradient=30*u*u*(1-u)**2/width;
    return -((p.speed*fraction*gradient)**2)*(y*y+z*z)/(32*Math.PI*r*r);
  }
  function wallMetric(p){
    if(!bubble(p.id))return null;
    // Coordinates measured in R. Align the complete cycle with Metric Lab t = −3…3.
    const config=cases.find(c=>c.name==='Formation and collapse');
    const pulse='smooth5((t+3)/2)*(1-smooth5((t-1)/2))';
    const factor=p.id==='rise'?'smooth5((t+3)/2)':p.id==='fall'?'(1-smooth5((t-1)/2))':pulse;
    const metric=T.compile(config.formulas.map(f=>f.replaceAll(pulse,factor)),{R:1,w:.5,v:p.speed,H:0,C:0});
    return time=>{
      const t=time/p.radius+(p.id==='fall'?1:-3);
      const q=[t,p.speed*t,1,0],m=T.curvature(metric,q);
      return {wallShift:m.g[0][1],rho:m.rho/p.radius**2,ricci:m.scalar/p.radius**2};
    };
  }
  function series(p,angle){
    const samples=Array.from({length:count},(_,i)=>{
      const t=start+i*step,h=wave(p,t);
      return {timeUs:t*unit,plus:h.plus,cross:h.cross,detector:project(h,angle),bubbleFraction:envelope(p.id,t/p.radius)};
    });
    const peak=Math.max(...samples.map(s=>Math.abs(s.detector)));
    // One-sided sinusoid amplitude, Hann window with coherent-gain correction.
    const window=samples.map((s,i)=>s.detector*(.5-.5*Math.cos(2*Math.PI*i/count)));
    const spectrum=Array.from({length:count/2+1},(_,k)=>{
      let x=0,y=0;
      for(let i=0;i<count;i++){
        const a=2*Math.PI*k*i/count;
        x+=window[i]*Math.cos(a);y-=window[i]*Math.sin(a);
      }
      return {kHz:k*1000/((end-start)*unit),amplitude:Math.hypot(x,y)*(k&&k<count/2?4:2)/count};
    });
    return {samples,spectrum,peak};
  }
  return {names,unit,start,end,count,step,bubble,envelope,wave,project,deform,density,wallMetric,series};
})();
if(typeof module==='object')module.exports=WaveLab;
