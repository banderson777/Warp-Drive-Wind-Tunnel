'use strict';
const KeplerFit=(()=>{
 const gm=4902.8,pi=Math.PI,steps=[1e-7,1e-7,1e-7,1e-7,1e-7,1e-7];
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),sum=a=>a.reduce((s,v)=>s+v,0),rms=x=>Math.sqrt(dot(x,x)/x.length);
 // Equinoctial eccentricity components in the ascending-node basis.
 // q = a/1800, e cos(w), e sin(w), argument of latitude (mean), node, inclination.
 function state(q,t){
  const [d,h,k,L,node,i]=q,a=d*1800,n=Math.sqrt(gm/a**3),m=L+n*t;
  let f=m;
  for(let j=0;j<4;j++)f-=(f-h*Math.sin(f)+k*Math.cos(f)-m)/(1-h*Math.cos(f)-k*Math.sin(f));
  const b=1/(1+Math.sqrt(1-h*h-k*k)),u=Math.cos(f),v=Math.sin(f),rate=n/(1-h*u-k*v);
  const x=a*((1-b*k*k)*u+b*h*k*v-h),y=a*((1-b*h*h)*v+b*h*k*u-k);
  const dx=a*rate*(-(1-b*k*k)*v+b*h*k*u),dy=a*rate*((1-b*h*h)*u-b*h*k*v);
  const c=Math.cos(node),s=Math.sin(node),l=Math.cos(i),r=Math.sin(i);
  return [c*x-s*l*y,s*x+c*l*y,r*y,c*dx-s*l*dy,s*dx+c*l*dy,r*dy];
 }
 function predict(q,{t,g}){
  const v=state(q,t),x=g[0]-v[0],y=g[1]-v[1],z=g[2]-v[2];
  return 1000*(x*(v[3]-g[3])+y*(v[4]-g[4])+z*(v[5]-g[5]))/Math.hypot(x,y,z);
 }
 function inverse(a,lambda=0){
  const n=a.length,scale=a.map((r,i)=>Math.sqrt(r[i]));
  if(!scale.every(x=>x>0))return null;
  const b=a.map((r,i)=>[...r.map((x,j)=>x/scale[i]/scale[j]+(i===j?lambda:0)),...a.map((_,j)=>+(i===j))]);
  for(let i=0;i<n;i++){
   const pivot=b[i][i];
   if(!(pivot>1e-11))return null;
   for(let j=i;j<2*n;j++)b[i][j]/=pivot;
   for(let k=0;k<n;k++)if(k!==i){
    const f=b[k][i];
    for(let j=i;j<2*n;j++)b[k][j]-=f*b[i][j];
   }
  }
  return b.map((r,i)=>r.slice(n).map((x,j)=>x/scale[i]/scale[j]));
 }
 const shift=(q,i,s)=>q.map((x,j)=>j===i?x+s:x);
 function jacobian(q,fn){
  return steps.map((s,i)=>{
   const m=fn(shift(q,i,-s));
   return fn(shift(q,i,s)).map((x,j)=>(x-m[j])/(2*s));
  });
 }
 function seeds(data){
  const out=[];
  for(const a of [1755,1795,1835]){
   const n=Math.sqrt(gm/a**3),cos=data.map(r=>Math.cos(n*r.t)),sin=data.map(r=>Math.sin(n*r.t));
   const y=data.map(r=>r.y+1000*dot(r.g.slice(0,3),r.g.slice(3))/Math.hypot(...r.g.slice(0,3)));
   const g=data[data.length>>1].g,C=dot(cos,y),D=dot(sin,y),cs=dot(cos,sin);
   const phase=Math.atan2(D*dot(cos,cos)-cs*C,C*dot(sin,sin)-cs*D);
   for(let j=0;j<24;j++){
    const node=pi*j/12,L=Math.atan2(-g[0]*Math.cos(node)-g[1]*Math.sin(node),g[2])-phase;
    const q=[a/1800,0,0,L,node,pi/2];
    out.push({q,error:rms(data.map(r=>predict(q,r)-r.y))});
   }
  }
  out.sort((a,b)=>a.error-b.error);
  // Keep both signs of the projected orbit and both node branches.
  const g=data[data.length>>1].g,az=Math.atan2(g[1],g[0]),byBranch=new Map();
  for(const {q} of out){
   const d=q[4]-az,key=2*Number(Math.sin(d)>0)+Number(Math.cos(d)>0);
   if(!byBranch.has(key))byBranch.set(key,q);
  }
  return [...byBranch.values()];
 }
 function solve(data){
  if(data.length<40||data.at(-1).t-data[0].t<5400)return null;
  const residual=q=>data.map(r=>predict(q,r)-r.y);
  let winner=null;
  for(let q of seeds(data)){
   let res=residual(q),err=rms(res),lambda=.001;
   for(let j=0;j<24;j++){
    const J=jacobian(q,residual),A=J.map(a=>J.map(b=>dot(a,b))),b=J.map(v=>-dot(v,res));
    let done=true;
    for(let k=0;k<9;k++){
     const inv=inverse(A,lambda);
     if(!inv)break;
     const alt=q.map((v,i)=>v+dot(inv[i],b));
     if(alt[0]*1800>1737&&alt[0]*1800<1900&&Math.hypot(alt[1],alt[2])<.04&&Math.abs(alt[5]-pi/2)<.12){
      const r=residual(alt),e=rms(r);
      if(e<err){done=err-e<1e-7;q=alt;res=r;err=e;lambda=Math.max(1e-10,lambda/4);break;}
     }
     lambda*=8;
    }
    if(done)break;
   }
   const e=Math.hypot(q[1],q[2]);
   if(q[0]*1800*(1-e)<1730||Math.abs(q[5]-pi/2)>.11999||e>.03999||err>30)continue;
   if(!winner||err<winner.err)winner={q,err};
  }
  if(!winner)return null;
  const {q,err}=winner;
  const j=jacobian(q,residual),inv=inverse(j.map(a=>j.map(b=>dot(a,b))));
  if(!inv)return null;
  const covariance=inv.map(r=>r.map(x=>x*err**2*data.length/(data.length-6)));
  return {q,err,covariance};
 }
 function detrend(y,t){
  const avg=sum(y)/y.length,mean=sum(t)/t.length,x=t.map(a=>a-mean),s=dot(x,y)/dot(x,x);
  return y.map((v,j)=>v-avg-x[j]*s);
 }
 function test(fit,data){
  const hold=data.filter(r=>r.kind==='hold'),x=data.filter(r=>r.kind==='x'),res=[];
  // X-band oscillator offset and slope are nuisance terms in the check only.
  for(let i=0,j;i<x.length;i=j){
   j=i+1;
   while(j<x.length&&x[j].id===x[i].id&&x[j].t-x[j-1].t<61)j++;
   if(j-i>=10&&fit){
    const arc=x.slice(i,j);
    res.push(...detrend(arc.map(r=>predict(fit.q,r)-r.y),arc.map(r=>r.t)));
   }
  }
  return {s:hold.length,x:res.length,sRms:fit&&hold.length?rms(hold.map(r=>predict(fit.q,r)-r.y)):null,xRms:res.length?rms(res):null};
 }
 function quadratic(y,t){
  const r=detrend(y,t),u=detrend(t.map(x=>x*x),t),s=dot(r,u)/dot(u,u);
  return r.map((v,j)=>v-s*u[j]);
 }
 function phase(q,times){
  let prev=0,total=0;
  return times.map((t,i)=>{
   const v=state(q,t).slice(3),k=dot(v,v)*5e14/299792458**2;
   if(i)total+=(t-times[i-1])*(k+prev)/2;
   prev=k;return total;
  });
 }
 function uncertainty(a,b,times){
  const curve=q=>quadratic(phase(q,times),times);
  const u=curve(a.q),v=curve(b.q),diff=u.map((x,i)=>x-v[i]),power=dot(diff,diff);
  if(power<1e-22)return null;
  let variance=0;
  for(const {q,covariance} of [a,b]){
   const j=jacobian(q,curve);
   for(let k=0;k<6;k++)for(let l=0;l<6;l++)variance+=covariance[k][l]*dot(j[k],j[l]);
  }
  return variance>=0?Math.sqrt(variance/power):null;
 }
 return {phase,quadratic,state,predict,solve,test,uncertainty,inverse};
})();
if(typeof module==='object')module.exports=KeplerFit;
