'use strict';
const WarpSkyRays=(()=>{
  const physics=typeof module==='object'?require('./physics.js'):Warp;
  const L=typeof module==='object'?require('./lensing.js'):Lensing;
  const cache=new Map(),edge=6.2;
  // Follow a future-directed photon backwards from an Eulerian camera.
  function shoot(s,angle,record=false){
    let state=[-edge,0,-Math.cos(angle),-Math.sin(angle)];
    const dt=Math.min(.045,s.width/10)/(1+s.speed);
    const initial=physics.hamiltonian(state,s),path=[];
    let drift=0;
    for(let step=0;step<1200;step++){
      const [x,y]=state;
      if(record)path.push([x,y]);
      const next=physics.step(state,-dt,s);
      drift=Math.max(drift,Math.abs(physics.hamiltonian(next,s)-initial));
      if(!Number.isFinite(drift)||drift>.001)break;
      if(next[0]>=edge){
        const f=(edge-x)/(next[0]-x),height=y+f*(next[1]-y);
        if(record)path.push([edge,height]);
        return {source:Math.atan2(height,2*edge),time:(step+f)*dt,drift,path};
      }
      if(next[0]<-edge||Math.abs(next[1])>100*edge)break;
      state=next;
    }
    return {source:null,time:null,drift,path};
  }
  function calculate(p,span){
    const key=JSON.stringify([p,span]);
    if(cache.has(key))return cache.get(key);
    const s={model:p.id,speed:p.speed,radius:p.radius,width:p.width};
    const scans=[],rays=[];
    const n=192;
    for(let i=0;i<=n;i++){
      const angle=i*span/n/L.mas;
      const record=i%12===0&&i<=n/2;
      const {source,path,time,drift}=shoot(s,angle,record);
      scans.push({angle,source,time,drift});
      if(record)rays.push({angle,path});
    }
    const result={...p,warp:true,span,scans,rays};
    if(cache.size>=6)cache.delete(cache.keys().next().value);
    cache.set(key,result);
    return result;
  }
  function map(m,x,y){
    const r=Math.hypot(x,y);
    if(!r)return [0,0];
    const f=r/m.span*(m.scans.length-1),i=Math.floor(f);
    const a=m.scans[i]?.source,b=m.scans[i+1]?.source;
    if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a-b)>.12)return null;
    const k=L.mas*(a+(f-i)*(b-a))/r;
    return [x*k,y*k];
  }
  return {shoot,calculate,map};
})();
if(typeof module==='object')module.exports=WarpSkyRays;
