'use strict';
const Orbits=(()=>{
  const A=typeof module==='object'?require('./astronomy.browser.min.js'):Astronomy;
  const AU=149597870.7,day=86400000,min=Date.UTC(1900,0),max=Date.UTC(2101,0)-1000;
  const bodies=[
    {name:'Earth',gm:398600.435507,r:6371},
    {name:'Moon',gm:4902.800118,r:1737.4},
    {name:'Sun',gm:132712440041.27942,r:695700}
  ];
  const names=['Earth','Moon','Sun','Earth surface','Earth–Moon midpoint','Earth–Moon line'];
  const scale=(v,k)=>v.map(x=>x*k),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const norm=a=>Math.hypot(...a),rot=A.Rotation_EQJ_ECL();
  function ecl(v,k=AU){
    const w=A.RotateVector(rot,v);
    return [w.x*k,w.y*k,w.z*k];
  }
  function positions(ms){
    const time=A.MakeTime(new Date(ms));
    return [[0,0,0],ecl(A.GeoMoon(time)),ecl(A.HelioVector('Earth',time),-AU)];
  }
  function probe(s,pos){
    if(s.origin===4)return scale(pos[1],.5);
    if(s.origin===5)return scale(pos[1],s.xyz[0]/100);
    if(s.origin!==3)return add(pos[s.origin],s.xyz);
    const time=A.MakeTime(new Date(s.ms)),rad=Math.PI/180;
    const [lat,lon,height]=s.xyz,angle=(A.SiderealTime(time)*15+lon)*rad,c=Math.cos(lat*rad);
    const v=new A.Vector(c*Math.cos(angle),c*Math.sin(angle),Math.sin(lat*rad),time);
    return ecl(A.RotateVector(A.Rotation_EQD_EQJ(time),v),bodies[0].r+height);
  }
  // Return the potential in J/kg, including a constant-density interior.
  function potential(i,d){
    const {r,gm}=bodies[i];
    return -gm*1e6*(d>=r?1/d:(3-(d/r)**2)/(2*r));
  }
  function term(i,b,p){
    const v=sub(b,p),d=norm(v),{r,gm}=bodies[i];
    return {d,g:scale(v,1000*gm/Math.max(r,d)**3),phi:potential(i,d),inside:d<r-1e-7};
  }
  function measure(s,pos=positions(s.ms)){
    const p=probe(s,pos),parts=pos.map((b,i)=>term(i,b,p));
    const g=parts.reduce((v,t)=>add(v,t.g),[0,0,0]);
    const phi=parts.reduce((v,t)=>v+t.phi,0);
    const tide=[1,2].reduce((v,i)=>add(v,sub(parts[i].g,term(i,pos[i],pos[0]).g)),[0,0,0]);
    return {utc:new Date(s.ms).toISOString(),pos,p,parts,g,phi,tide,relative:add(parts[0].g,tide)};
  }
  // Remove the constant and linear parts of each external potential at Earth.
  // Rationalized second-order remainder avoids cancellation near the origin.
  function surface(pos,layer){
    const terms=pos.map(([x,y,z],i)=>{
      const B=Math.hypot(x,y,z),{gm,r}=bodies[i];
      if(i===0||layer==='total')return (u,v,w)=>potential(i,Math.sqrt((u-x)**2+(v-y)**2+(w-z)**2));
      return (u,v,w)=>{
        const d=Math.sqrt((u-x)**2+(v-y)**2+(w-z)**2),dot=u*x+v*y+w*z;
        if(d<r)return potential(i,d)+gm*1e6/B*(1+dot/B**2);
        const a=(u*u+v*v+w*w)/(B*B),q=a-2*dot/(B*B),t=d/B;
        return gm*1e6/(2*B)*(a-q*q*(2+t)/(t*(1+t)**2));
      };
    });
    return (x,y,z)=>(layer==='tide'?0:terms[0](x,y,z))+terms[1](x,y,z)+terms[2](x,y,z);
  }
  function defaults(){
    return {revision:'orbit-1',ms:Math.floor(Date.now()/1000)*1000,step:21600,origin:4,xyz:[0,0,0],
      layer:'relative',view:'well',focus:'pair',metric:'tide'};
  }
  function validate(s){
    if(s?.revision!=='orbit-1'||!Number.isInteger(s.ms)||s.ms%1000||s.ms<min||s.ms>max||
      s.windowStart!==undefined&&(!Number.isInteger(s.windowStart)||s.windowStart<min||s.windowStart>s.ms||
        s.windowStart+120*s.step*1000>max||s.windowStart+120*s.step*1000<s.ms||(s.ms-s.windowStart)%(s.step*1000))||
      ![60,3600,21600,86400,604800].includes(s.step)||![0,1,2,3,4,5].includes(s.origin)||
      !['total','relative','tide'].includes(s.layer)||!['well','map'].includes(s.view)||
      !['pair','earth','moon','probe'].includes(s.focus)||!['g','relative','tide','phi'].includes(s.metric)||
      !Array.isArray(s.xyz)||s.xyz.length!==3||!s.xyz.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e12)||
      s.origin===5&&(s.xyz[0]<-15||s.xyz[0]>115)||
      s.origin===3&&(Math.abs(s.xyz[0])>90||Math.abs(s.xyz[1])>180||s.xyz[2]<0))
      throw Error('Check UTC time, probe frame and coordinate limits.');
  }
  return {AU,day,min,max,bodies,names,scale,add,sub,norm,positions,probe,measure,surface,defaults,validate};
})();
if(typeof module==='object')module.exports=Orbits;
