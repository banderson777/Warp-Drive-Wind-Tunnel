'use strict';
// Equatorial observer at infinity. Geometric units with M = E = 1.
const StrongField=(()=>{
  function hole(a,q){
    if(!Number.isFinite(a)||!Number.isFinite(q)||a*a+q*q>=1)throw Error('Require spin² + charge² < 1.');
    const horizon=1+Math.sqrt(1-a*a-q*q);
    return {a,q,horizon,ergo:1+Math.sqrt(1-q*q),omega:a/(horizon*horizon+a*a)};
  }
  function potential({a,q},x,y){
    const b=-x,eta=y*y,K=(b-a)**2+eta;
    return {b,eta,K,A:a*a-b*b-eta,C:q*q*K+a*a*eta};
  }
  const radial=({A,K,C},u)=>1+u*u*(A+u*(2*K-C*u));
  function captured(h,x,y){
    const p=potential(h,x,y),{A,K,C}=p;
    // First minimum of R/r⁴ in reciprocal radius before the outer horizon.
    const disc=9*K*K+8*C*A;
    if(A>=0||disc<=0)return true;
    const u=-2*A/(3*K+Math.sqrt(disc));
    return u>=1/h.horizon||radial(p,u)>0;
  }
  function boundary(h,n=256){
    return Array.from({length:n},(_,i)=>{
      const phi=2*Math.PI*i/n,c=Math.cos(phi),s=Math.sin(phi);
      let lo=0,hi=12;
      for(let k=0;k<46;k++){
        const mid=(lo+hi)/2;
        if(captured(h,mid*c,mid*s))lo=mid;else hi=mid;
      }
      return [lo*c,lo*s];
    });
  }
  function ray(h,x,y,step=.002){
    const {a,q,horizon}=h,p=potential(h,x,y),{b,eta,K,A,C}=p;
    const path=[];
    let state=[0,1,0,y,0],error=0,stop='step limit';
    function rhs([u,v,m,w]){
      const D=1-2*u+(a*a+q*q)*u*u;
      return [v,u*(A+u*(3*K-2*C*u)),w,m*(A-2*a*a*m*m),
        b/(1-m*m)+a*(2*u-(q*q+a*b)*u*u)/D];
    }
    for(let i=0;i<16000;i++){
      const [u,v,m,w,phi]=state;
      if(!state.every(Number.isFinite)||Math.abs(m)>=1){stop='axis limit';break;}
      if(v<0&&u<1/14){stop='escaped';break;}
      if(u>=1/(horizon+.025)){stop='near horizon';break;}
      error=Math.max(error,Math.abs(v*v-radial(p,u)),Math.abs(w*w-eta-m*m*(A-a*a*m*m)));
      if(error>1e-4){stop='error limit';break;}
      if(u>=1/14){
        const r=1/u,s=Math.sqrt(1-m*m);
        path.push([r*s*Math.cos(phi),r*m,r*s*Math.sin(phi)]);
      }
      const dt=Math.min(step,.02/Math.max(.01,Math.abs(rhs(state)[4])));
      const add=(d,k)=>state.map((v,j)=>v+dt*k*d[j]);
      const k1=rhs(state),k2=rhs(add(k1,.5)),k3=rhs(add(k2,.5)),k4=rhs(add(k3,1));
      state=add(k1.map((a,j)=>(a+2*k2[j]+2*k3[j]+k4[j])/6),1);
    }
    return {x,y,capture:captured(h,x,y),stop,error,path};
  }
  return {hole,captured,boundary,ray};
})();
if(typeof module==='object')module.exports=StrongField;
