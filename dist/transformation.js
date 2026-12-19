'use strict';
const TransformationOptics=(()=>{
  const warp=typeof module==='object'?require('./physics.js'):Warp;
  const names={vacuum:'Vacuum',cloak:'Finite cloak',focus:'Concentrator',lens:'Luneburg lens',glass:'Positive slab',negative:'Negative slab',tamm:'Warp analog'};
  const X=3.2,Y=2,R=1.35;
  const radial=p=>p.id==='cloak'||p.id==='focus';
  const slab=p=>p.id==='glass'||p.id==='negative';
  const index=p=>p.id==='negative'?-p.index:p.index;
  // Extend the radial transformation continuously through a finite core.
  function radii(p){
    const large=R*p.core,small=large*p.ratio;
    const [a,d]=p.id==='cloak'?[large,small]:[small,large];
    return {a,d,slope:(R-a)/(R-d)};
  }
  function transform(p,x,y){
    const {a,d,slope}=radii(p),r=Math.hypot(x,y);
    const scale=r>=R?1:r<=d?a/d:(a+slope*(r-d))/r;
    return [x*scale,y*scale];
  }
  // Tamm medium, Anderson et al. Eqs. 7, 10, 11. Derivatives w.r.t. spheroidal radius.
  function tamm(p,x,y){
    const v=p.beta,b=v*v,u=1-b,r=Math.sqrt(u*x*x+y*y);
    const [f,df]=warp.profile(r,{radius:1,width:p.width});
    const h=1-f,D=1-b*h*h,N=v*f*(1+b*h)*p.coupling;
    const a=u/D,G=N/D,dD=2*b*h*df;
    return {a,G,da:-a*dD/D,dG:(v*p.coupling*df*(1+b*(1-2*f))-G*dD)/D,
      rx:r?u*x/r:0,ry:r?y/r:0};
  }
  // Scan from the center along x. Radial and tangential values are relative ε and μ.
  function material(p,x){
    x=Math.abs(x);
    if(radial(p)){
      const {a,d,slope}=radii(p);
      if(x>=R)return [1,1];
      if(x<a)return [d/a,d/a];
      const virtual=d+(x-a)/slope;
      return [slope*(virtual/x)**2,1/slope];
    }
    if(p.id==='tamm'){const {a,G}=tamm(p,x,0);return [a,G];}
    if(slab(p))return [x<p.thickness/2?index(p):1];
    if(p.id==='lens')return [x<p.radius?Math.sqrt(2-(x/p.radius)**2):1];
    return [1];
  }
  function traceTamm(p,b,m,dt){
    const y0=b-X*m,{a,G}=tamm(p,-X,y0);
    // Specify the incident ray tangent, not the wave normal.
    const q=a/Math.sqrt(1+m*m/a);
    let state=[-X,y0,G+q,m*q/a],drift=0;
    const path=[[-X,y0]];
    function flow([x,y,k,l]){
      const {a,G,da,dG,rx,ry}=tamm(p,x,y),u=k-G;
      const force=u*dG+(a-.5*l*l)*da;
      return [u,a*l,force*rx,force*ry];
    }
    const advance=(k,f)=>state.map((s,i)=>s+dt*f*k[i]);
    for(let i=0;i<Math.ceil(32/dt);i++){
      const k1=flow(state),k2=flow(advance(k1,.5)),k3=flow(advance(k2,.5)),k4=flow(advance(k3,1));
      state=state.map((s,j)=>s+dt*(k1[j]+2*k2[j]+2*k3[j]+k4[j])/6);
      const [x,y,k,l]=state,{a,G}=tamm(p,x,y);
      drift=Math.max(drift,Math.abs((k-G)**2+a*l*l-a*a));
      path.push([x,y]);
      if(Math.abs(x)>=X||Math.abs(y)>=Y)break;
    }
    return {path,drift};
  }
  function geometric(p,b,m){
    const start=[-X,b-X*m],end=[X,b+X*m];
    if(p.id==='vacuum')return [start,end];
    if(slab(p)){
      const w=p.thickness,s=m/Math.hypot(1,m)/index(p);
      const y=b-w*m/2,exit=y+w*s/Math.sqrt(1-s*s);
      return [start,[-w/2,y],[w/2,exit],[X,exit+m*(X-w/2)]];
    }
    const r=p.id==='lens'?p.radius:R;
    const intersect=radius=>{
      const det=radius*radius*(1+m*m)-b*b;
      return det<=0?[]:[-1,1].map(sign=>(-m*b+sign*Math.sqrt(det))/(1+m*m));
    };
    const hits=intersect(r);
    if(!hits.length)return [start,end];
    if(radial(p)){
      const bounds=[...hits,...intersect(radii(p).d)].sort((a,b)=>a-b);
      const path=[start];
      for(let i=1;i<bounds.length;i++)for(let j=0;j<=100;j++){
        if(i>1&&!j)continue;
        const x=bounds[i-1]+(bounds[i]-bounds[i-1])*j/100;
        path.push(transform(p,x,b+m*x));
      }
      return [...path,end];
    }
    // Luneburg n²=2−r²/R² gives a harmonic oscillator inside the lens.
    const x0=hits[0],y0=b+m*x0,x1=r/Math.hypot(1,m),y1=m*x1;
    const path=[start];
    for(let i=0;i<=120;i++){
      const t=i*Math.PI/240;
      path.push([x0*Math.cos(t)+x1*Math.sin(t),y0*Math.cos(t)+y1*Math.sin(t)]);
    }
    return [...path,[x1-10*x0,y1-10*y0]];
  }
  function trace(p,b,fan=false,dt=.012){
    const m=fan?b/X:0;
    const {path,drift}=p.id==='tamm'?traceTamm(p,b,m,dt):{path:geometric(p,b,m),drift:null};
    let boundary='step limit',length=0,angle=null;
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],[x1,y1]=path[i],dx=x1-x,dy=y1-y;
      let f=1;
      if(Math.abs(x1)>=X){f=(Math.sign(x1)*X-x)/dx;boundary=x1>0?'right':'left';}
      if(Math.abs(y1)>=Y&&(Math.sign(y1)*Y-y)/dy<=f){
        f=(Math.sign(y1)*Y-y)/dy;boundary='side';
      }
      length+=Math.hypot(dx,dy)*f;
      if(boundary!=='step limit'){
        angle=Math.atan2(dy,dx)*180/Math.PI;
        path[i]=[x+f*dx,y+f*dy];path.length=i+1;break;
      }
    }
    return {b,path,boundary,length,angle,drift};
  }
  function solve(p,fan){
    if(!Object.hasOwn(names,p.id))throw Error('Unknown medium');
    const rays=Array.from({length:17},(_,i)=>trace(p,(i-8)*.16,fan));
    const samples=Array.from({length:321},(_,i)=>[i/100,...material(p,i/100)]);
    return {rays,samples};
  }
  return {names,X,Y,R,radial,slab,index,radii,transform,tamm,material,trace,solve};
})();
if(typeof module==='object')module.exports=TransformationOptics;
