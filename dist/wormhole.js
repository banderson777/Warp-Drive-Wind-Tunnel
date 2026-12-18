'use strict';
// Equatorial null geodesics, E = 1. x changes sign at the throat.
const Wormhole=(()=>{
  const models={
    ellis:['Ellis–Bronnikov','1204.3710','R² = a² + x², A = B = 1'],
    wide:['Generalized Ellis · n = 4','1910.08746','R⁴ = a⁴ + x⁴, A = B = 1'],
    teo:['Teo · rotating','gr-qc/9803098','R² = a² + x², B = 1 + a/R, ω = 2J/R³'],
    bounce:['Simpson–Visser','1812.07114','R² = a² + x², A = 1 − 2M/R, B = 1/A']
  };
  function geometry(id,a=1,j=0,m=.3){
    if(!Object.hasOwn(models,id)||![a,j,m].every(Number.isFinite)||a<=0||a>=8||Math.abs(j)>.45||m<0||m>=.5)throw Error('Outside traversable parameter range.');
    const n=id==='wide'?4:2,J=id==='teo'?j*a*a:0,M=id==='bounce'?m*a:0;
    const X=(8**n-a**n)**(1/n);
    function at(x){
      const r=(x**n+a**n)**(1/n),d=(x/r)**(n-1);
      const A=1-2*M/r,B=id==='teo'?1+a/r:1/A,w=2*J/r**3;
      const dA=2*M*d/r**2,dB=id==='teo'?-a*d/r**2:-dA/A**2;
      return {r,d,A,B,w,dA,dB,dw:-3*w*d/r};
    }
    return {id,a,J,M,X,at};
  }
  function threshold(g,sign){
    const peak=Math.max(g.a,3*g.M,Math.sqrt(Math.max(0,-6*sign*g.J)));
    const barrier=Math.sqrt(1-2*g.M/peak)/peak+sign*2*g.J/peak**3;
    return {peak,impact:1/barrier};
  }
  function trace(g,b,h=.012){
    const {X,at}=g;
    const potential=({A,B,r,w})=>((1-w*b)**2/A-(b/r)**2)/B;
    function rhs([x,v]){
      const f=at(x),{A,B,r,w,dA,dB,d,dw}=f,k=1-w*b;
      const accel=(-2*b*dw*k/A-k*k*dA/A**2+2*b*b*d/r**3-potential(f)*dB)/(2*B);
      return [v,accel,b/r**2+w*k/A,k/A];
    }
    // Double roots are unstable to integration error. Detect the true critical
    // orbit from the maximum barrier sqrt(A)/R + sign(b) ω.
    const {peak,impact}=threshold(g,Math.sign(b));
    const critical=Math.abs(1-Math.abs(b)/impact)<1e-11;
    const initial=potential(at(X));
    if(!(initial>0&&h>0))throw Error('Ray cannot enter at R = 8.');
    let s=[X,-Math.sqrt(initial),0,0],residual=0,closest=8,exit='Unresolved';
    const path=[s];
    for(let i=0;i<Math.ceil(60/h);i++){
      if(critical&&at(s[0]).r-peak<1e-6)break;
      const add=(k,f)=>s.map((v,j)=>v+f*h*k[j]);
      const k1=rhs(s),k2=rhs(add(k1,.5)),k3=rhs(add(k2,.5)),k4=rhs(add(k3,1));
      const next=add(k1.map((v,j)=>(v+2*k2[j]+2*k3[j]+k4[j])/6),1);
      const [x,v]=next,f=at(x);
      residual=Math.max(residual,Math.abs(v*v-potential(f)));
      if(!Number.isFinite(residual)||residual>1e-5)break;
      closest=Math.min(closest,f.r);
      if(Math.abs(x)>=X){
        const fraction=(Math.sign(x)*X-s[0])/(x-s[0]);
        s=s.map((q,k)=>q+fraction*(next[k]-q));
        exit=x<0?'Traversed':'Returned';path.push(s);break;
      }
      s=next;
      if(i%4===0)path.push(s);
    }
    if(exit==='Traversed')closest=g.a;
    if(critical||exit!=='Unresolved'&&((exit==='Traversed')!==(Math.abs(b)<impact)))exit='Unresolved';
    return {b,impact,peak,path,exit,residual,closest,critical,phi:s[2],time:s[3]};
  }
  // Spatial embedding at fixed t. z is diagram height, never a physical axis.
  function embedding(g){
    const z=[0],dx=g.X/800;
    for(let i=0;i<800;i++){
      const {B,d}=g.at((i+.5)*dx);
      z.push(z[i]+dx*Math.sqrt(Math.max(0,B-d*d)));
    }
    return x=>{
      const u=Math.min(800,Math.abs(x)/dx),i=Math.min(799,Math.floor(u));
      return Math.sign(x)*(z[i]+(z[i+1]-z[i])*(u-i));
    };
  }
  return {models,geometry,threshold,trace,embedding};
})();
if(typeof module==='object')module.exports=Wormhole;
