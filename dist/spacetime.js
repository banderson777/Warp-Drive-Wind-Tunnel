'use strict';
const SpacetimeMedia=(()=>{
  const names={uniform:'Uniform medium',step:'Time interface',matched:'Matched switch',slab:'Time slab',
    crystal:'Time crystal',grating:'Traveling grating',front:'Moving front',pulse:'Moving pulse'};
  const moving=id=>['grating','front','pulse'].includes(id);
  const N=320,M=120,T=6,X=4,n0=1.5,z0=1/n0,k=2*Math.PI;
  const position=i=>2*X*i/N-X,time=j=>T*j/M;
  // Spatially uniform media. Carry complex D,B across each time boundary.
  function events(p){
    if(p.id==='uniform')return [];
    if(p.id==='crystal'){
      const list=[];
      for(let j=0;j*p.period<T-1e-10;j++){
        list.push([j*p.period,p.high]);
        const off=(j+p.duty)*p.period;
        if(off<=T)list.push([off,n0]);
      }
      if(Math.abs(Math.round(T/p.period)*p.period-T)<1e-10)list.push([T,p.high]);
      return list;
    }
    return p.id==='slab'?[[p.at,p.high],[p.at+p.duration,n0]]:[[p.at,p.high]];
  }
  function temporal(p,t,list=events(p)){
    let n=n0,z=z0,dr=1,di=0,br=z0,bi=0,last=0;
    function advance(dt){
      const c=Math.cos(k*dt/n),s=Math.sin(k*dt/n);
      [dr,di,br,bi]=[dr*c+bi*s/z,di*c-br*s/z,br*c+di*s*z,bi*c-dr*s*z];
    }
    for(const [at,next] of list){
      if(at>t+1e-10)break;
      advance(at-last);last=at;n=next;z=p.id==='matched'?z0:1/n;
    }
    advance(t-last);
    const plus=.5*Math.hypot(dr+br/z,di+bi/z),minus=.5*Math.hypot(dr-br/z,di-bi/z);
    return {n,z,dr,di,br,bi,plus,minus,frequency:n0/n,energy:n0*z*(plus*plus+minus*minus)/(n*z0)};
  }
  function floquet(p){
    const a=k*p.period*p.duty/p.high,b=k*p.period*(1-p.duty)/n0;
    const halfTrace=Math.cos(a)*Math.cos(b)-.5*(p.high/n0+n0/p.high)*Math.sin(a)*Math.sin(b);
    const growth=Math.abs(halfTrace)>1+1e-12?Math.acosh(Math.abs(halfTrace))/p.period:0;
    return {halfTrace,growth};
  }
  // ξ=x-u(t-T/2). Return n and dn/dξ for a constant-impedance pattern.
  function profile(p,q){
    const d=p.high-n0;
    if(p.id==='grating'){
      const a=k/p.spacing;
      return [n0+d*(1+Math.cos(a*q))/2,-d*a*Math.sin(a*q)/2];
    }
    const a=Math.tanh(q/p.width),b=1-a*a;
    return p.id==='front'?[n0+d*(1+a)/2,d*b/(2*p.width)]:[n0+d*b,-2*d*a*b/p.width];
  }
  function horizons(p){
    if(!moving(p.id)||p.high===n0)return [];
    const h=(1/p.speed-n0)/(p.high-n0);
    if(h<=1e-12||h>=1-1e-12)return [];
    const roots=[];
    if(p.id==='front')roots.push(p.width*Math.atanh(2*h-1));
    if(p.id==='pulse'){
      const a=p.width*Math.acosh(1/Math.sqrt(h));roots.push(-a,a);
    }
    if(p.id==='grating'){
      const a=p.spacing*Math.acos(2*h-1)/k;
      const span=X+p.speed*T/2;
      for(let j=-Math.ceil(span/p.spacing);j<=Math.ceil(span/p.spacing);j++){
        for(const q of [j*p.spacing-a,j*p.spacing+a])if(Math.abs(q)<span)roots.push(q);
      }
    }
    return roots.map(q=>({q,type:profile(p,q)[1]>0?'converging':'diverging'}));
  }
  function backStep(p,q,dt){
    const [a,da]=profile(p,q),v1=p.speed-1/a;
    const [b,db]=profile(p,q+dt*v1/2),v2=p.speed-1/b;
    const [c,dc]=profile(p,q+dt*v2/2),v3=p.speed-1/c;
    const [d,dd]=profile(p,q+dt*v3),v4=p.speed-1/d;
    q+=dt*(v1+2*v2+2*v3+v4)/6;
    return [q,dt*(da/(a*a)+2*db/(b*b)+2*dc/(c*c)+dd/(d*d))/6];
  }
  // Reuse the autonomous backward flow on a comoving grid at every output time.
  function backGrid(p){
    const scale=80,mid=Math.ceil((X+T*p.speed/2)*scale)+3;
    const q=new Float64Array(2*mid+1),logJ=new Float64Array(q.length);
    for(let i=0;i<q.length;i++)q[i]=(i-mid)/scale;
    function advance(){
      for(let i=0;i<q.length;i++){
        const next=backStep(p,q[i],T/M);
        q[i]=next[0];logJ[i]+=next[1];
      }
    }
    function cubic(arr,i,s){
      const a=arr[i-1],b=arr[i],c=arr[i+1],d=arr[i+2];
      return b+s*.5*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)));
    }
    function at(x,t){
      const ξ=x-p.speed*(t-T/2),v=mid+ξ*scale,i=Math.floor(v);
      const x0=cubic(q,i,v-i)-p.speed*T/2,J=Math.exp(cubic(logJ,i,v-i));
      return {n:profile(p,ξ)[0],J,D:J*Math.cos(k*x0)};
    }
    return {advance,at};
  }
  // Backtrace a right-going characteristic and its log Jacobian. No domain walls.
  function characteristic(p,x,t,step=.1){
    let q=x-p.speed*(t-T/2),logJ=0;
    const [n]=profile(p,q);
    const count=Math.ceil(t/step),dt=count?t/count:0;
    for(let j=0;j<count;j++){
      const next=backStep(p,q,dt);q=next[0];logJ+=next[1];
    }
    const x0=q-p.speed*T/2,J=Math.exp(logJ);
    return {n,x0,J,D:J*Math.cos(k*x0),frequency:J*profile(p,q)[0]/n};
  }
  function solve(p){
    if(!Object.hasOwn(names,p.id))throw Error('Unknown medium');
    const travel=moving(p.id),switches=travel?[]:events(p);
    const rows=[],grid=travel?backGrid(p):null;
    let peak=0,maxJ=1;
    for(let j=0;j<=M;j++){
      if(j&&grid)grid.advance();
      const t=time(j),state=travel?null:temporal(p,t,switches);
      const D=[],index=[];
      for(let i=0;i<=N;i++){
        const x=position(i);
        if(travel){
          const c=grid.at(x,t);
          D.push(c.D);index.push(c.n);maxJ=Math.max(maxJ,c.J);
        }else{
          D.push(state.dr*Math.cos(k*x)-state.di*Math.sin(k*x));index.push(state.n);
        }
        peak=Math.max(peak,Math.abs(D[i]));
      }
      rows.push({t,D,index,state});
    }
    return {rows,peak,maxJ,switches,horizons:horizons(p),band:p.id==='crystal'?floquet(p):null};
  }
  return {names,moving,N,M,T,X,n0,z0,position,time,events,temporal,floquet,profile,horizons,characteristic,solve};
})();
if(typeof module==='object')module.exports=SpacetimeMedia;
