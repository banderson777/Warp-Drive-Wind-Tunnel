'use strict';
const K=require('../dist/kepler-fit'),S=require('../dist/afs-spice'),fs=require('node:fs'),path=require('node:path');
const dot=(u,v)=>u.reduce((s,x,i)=>s+x*v[i],0);
const multiply=(M,v)=>M.map(r=>dot(r,v));
const theta=t=>2*Math.PI*(t-383891406)/(86400*27.32166);
const basis=t=>[1,(t-390000000)/1e7,Math.cos(theta(t)),Math.sin(theta(t)),Math.cos(2*theta(t)),Math.sin(2*theta(t))];
// A broad common plane for initialization only, derived from the low training
// residual GLGM-3 arcs. Subsequent six-state fits have no plane constraint.
function planes(dir,arcs){
 const samples=[],reference=383891406,rot=S.frame(reference);
 for(const arc of arcs)for(const sat of ['a','b']){
  const base=path.join(dir,'l1-'+arc.id+sat);
  if(!fs.existsSync(base+'.txt'))continue;
  const [,err,,i]=fs.readFileSync(base+'.txt','utf8').split('\n')[0].split(' ').map(Number);
  if(err>.15)continue;
  const data=fs.readFileSync(base+'.bin'),t=arc.start+60*i;
  const [x,y,z,a,b,c]=Array.from({length:6},(_,j)=>data.readDoubleLE(i*96+j*8));
  const h=rot([y*c-z*b,z*a-x*c,x*b-y*a,0,0,0]);
  samples.push({node:Math.atan2(h[0],-h[1]),inc:Math.acos(h[2]/Math.hypot(...h)),t});
 }
 const X=basis(0).map((_,k)=>samples.map(r=>basis(r.t)[k]));
 const inv=K.inverse(X.map(x=>X.map(y=>dot(x,y))));
 const fit=k=>multiply(inv,X.map(x=>dot(x,samples.map(r=>r[k]))));
 const a=fit('node'),b=fit('inc');
 return {a,b,count:samples.length,reference};
}
function initialize(plane,train,mid){
 const rotate=S.frame(plane.reference),t0=train.reduce((t,r)=>Math.abs(r.t-mid)<Math.abs(t-mid)?r.t:t,train[0].t);
 const data=train.filter(r=>Math.abs(r.t-t0)<=14400).map(r=>({t:r.t-t0,y:r.y,g:rotate(r.g.slice())}));
 if(data.length<40)return null;
 const node=dot(plane.a,basis(t0)),inc=dot(plane.b,basis(t0));
 const residual=q=>data.map(r=>K.predict(q,r)-r.y);
 let best=Infinity,q;
 for(const axis of [1750,1770,1790,1810]){
  // Solve for the argument of latitude from the two circular quadratures.
  const Z=data.map(r=>-1000*dot(r.g.slice(0,3),r.g.slice(3))/Math.hypot(...r.g.slice(0,3)));
  const X=[0,Math.PI/2].map(p=>data.map((r,i)=>K.predict([axis/1800,0,0,p,node,inc],r)-Z[i]));
  const M=K.inverse(X.map(x=>X.map(y=>dot(x,y))));
  if(!M)continue;
  const [x,y]=multiply(M,X.map(v=>dot(v,data.map((r,i)=>r.y-Z[i]))));
  const z=[axis/1800,0,0,Math.atan2(y,x),node,inc],r=residual(z),cost=dot(r,r);
  if(cost<best){q=z;best=cost;}
 }
 if(!q)return null;
 for(let it=0;it<8;it++){
  const r=residual(q),J=q.slice(0,4).map((_,k)=>residual(q.map((v,i)=>v+(k===i?1e-7:0))).map((x,i)=>(x-r[i])/1e-7));
  const M=K.inverse(J.map(x=>J.map(y=>dot(x,y))),.000001);
  if(!M)break;
  const d=multiply(M,J.map(v=>-dot(v,r)));
  const alt=q.map((x,k)=>x+(d[k]||0)),z=residual(alt);
  if(!(dot(z,z)<dot(r,r)))break;
  q=alt;
 }
 if(!(q[0]*1800>1737&&q[0]*1800<1850&&Math.hypot(q[1],q[2])<.05))return null;
 return {q,t:t0,frame:plane.reference};
}
module.exports={planes,initialize};
