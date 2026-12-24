'use strict';
const Solar=(()=>{
  const node=typeof module==='object';
  const A=node?require('./astronomy.browser.min'):Astronomy,D=node?require('./moon-samples'):MoonSamples;
  const O=node?require('./orbits'):Orbits,{norm,scale,add,sub,AU,day}=O,tau=2*Math.PI,rot=A.Rotation_EQJ_ECL();
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const unit=v=>scale(v,1/norm(v));
  const ecl=v=>{const w=A.RotateVector(rot,v);return scale([w.x,w.y,w.z],AU);};
  // Individual GMs, not planetary system totals. Distances in km and periods in days.
  const bodies={},planets=['Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune'];
  const put=(name,gm,r,parent,id,period)=>bodies[name]={name,gm,r,parent,id,period};
  put('Sun',O.bodies[2].gm,695700);
  for(const args of [['Mercury',22031.8685514,2439.4],['Venus',324858.592,6051.8],['Earth',398600.435507,6371],
    ['Mars',42828.37362069909,3389.5],['Jupiter',126686531.9003704,69911],['Saturn',37931206.23436167,58232],
    ['Uranus',5793951.256527211,25362],['Neptune',6835103.145462294,24622],['Pluto',869.6138177608748,1188.3]])put(...args,'Sun');
  const moons={
    Earth:[['Moon',4902.800118,1737.4,301,27.322]],
    Mars:[['Phobos',.0007087,11.08,401,.31891023],['Deimos',.0000962,6.2,402,1.26244]],
    Jupiter:[['Io',5959.91547,1821.49,501,1.76914],['Europa',3202.7121,1560.8,502,3.55118],['Ganymede',9887.83275,2631.2,503,7.15455],
      ['Callisto',7179.2834,2410.3,504,16.689],['Amalthea',.16456,83.5,505,.498179],['Himalia',.15155,85,506,250.6]],
    Saturn:[['Mimas',2.50349,198.2,601,.942422],['Enceladus',7.21037,252.1,602,1.370218],['Tethys',41.21353,531.1,603,1.887802],
      ['Dione',73.11607,561.4,604,2.736916],['Rhea',153.94175,763.5,605,4.517503],['Titan',8978.1371,2574.76,606,15.94542],
      ['Hyperion',.37049,135,607,21.27666],['Iapetus',120.51511,734.3,608,79.331],['Phoebe',.55479,106.5,609,550.31]],
    Uranus:[['Miranda',4.3,235.8,705,1.413479],['Ariel',83.5,578.9,701,2.52038],['Umbriel',85.1,584.7,702,4.14418],
      ['Titania',226.9,788.9,703,8.70587],['Oberon',205.3,761.4,704,13.46324]],
    Neptune:[['Triton',1428.49546,1352.6,801,5.876994],['Proteus',2.58342,208,808,1.122315],
      ['Nereid',4*Math.PI/3*170**3*1e9*1500*6.6743e-20,170,802,360.14]],
    Pluto:[['Charon',106.1,606,901,6.387222]]
  };
  for(const [p,list] of Object.entries(moons))for(const [n,g,r,id,P] of list)put(n,g,r,p,id,P);
  const names=Object.keys(bodies);
  // Propagate both bounding Horizons states along their osculating ellipses
  // with a sidereal period, then interpolate the small position discrepancy.
  function satellite(b,tt){
    const data=D[b.id],step=73415/2400,u=(tt+36524.5)/step,i=Math.max(0,Math.min(2399,Math.floor(u)));
    function arc(j){
      const k=6*j,p=data.slice(k,k+3).map(x=>x/1000),v=data.slice(k+3,k+6).map(x=>x/1e8);
      const gm=bodies[b.parent].gm+b.gm,h=cross(p,v),ev=sub(scale(cross(v,h),1/gm),unit(p)),e=norm(ev);
      const x=unit(ev),y=cross(unit(h),x),a=1/(2/norm(p)-dot(v,v)/gm),q=Math.sqrt(1-e*e);
      let E=Math.atan2(dot(p,y)/(a*q),dot(p,x)/a+e);
      const M=E-e*Math.sin(E)+tau*(u-j)*step/b.period;
      E=M;
      for(let n=0;n<8;n++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
      return add(scale(x,a*(Math.cos(E)-e)),scale(y,a*q*Math.sin(E)));
    }
    return add(scale(arc(i),1-u+i),scale(arc(i+1),u-i));
  }
  function positions(ms){
    const t=A.MakeTime(new Date(ms)),pos={Sun:[0,0,0]},jov=A.JupiterMoons(t);
    for(const name of [...planets,'Pluto'])pos[name]=ecl(A.HelioVector(name,t));
    for(const b of Object.values(bodies)){
      if(!b.id)continue;
      const offset=b.id===301?ecl(A.GeoMoon(t)):b.id>=501&&b.id<=504?ecl(jov[b.name.toLowerCase()]):satellite(b,t.tt);
      // Planetary ephemerides for Pluto give the system barycenter.
      if(b.id===901)pos.Pluto=sub(pos.Pluto,scale(offset,b.gm/(bodies.Pluto.gm+b.gm)));
      pos[b.name]=add(pos[b.parent],offset);
    }
    return pos;
  }
  function roots(mu){
    // Coordinate x is measured from the primary, separation = 1.
    const f=x=>x-mu-(1-mu)*Math.sign(x)/x**2-mu*Math.sign(x-1)/(x-1)**2;
    return [[0,1],[1,3],[-2,0]].map(([l,r])=>{
      for(let n=0;n<70;n++){const m=(l+r)/2;if(f(m)>0)r=m;else l=m;}
      return (l+r)/2;
    });
  }
  function geometry(s,pos){
    const a=pos[s.a],b=pos[s.b],r=sub(b,a),d=norm(r),u=unit(r);
    const later=positions(s.ms+60000),earlier=positions(s.ms-60000);
    const dr=sub(sub(later[s.b],later[s.a]),sub(earlier[s.b],earlier[s.a]));
    const w=unit(cross(r,dr)),v=cross(w,u),mu=bodies[s.b].gm/(bodies[s.a].gm+bodies[s.b].gm);
    const place=(x,y=0)=>add(a,add(scale(u,x*d),scale(v,y*d)));
    const points=[...roots(mu).map(x=>place(x)),place(.5,Math.sqrt(.75)),place(.5,-Math.sqrt(.75))];
    return {a,b,u,v,w,d,mu,points};
  }
  function field(s,pos,p){
    let g=[0,0,0],phi=0;
    const parts=s.active.map(name=>{
      const {r,gm}=bodies[name],delta=sub(pos[name],p),d=norm(delta);
      const vec=scale(delta,gm*1000/Math.max(r,d)**3),pot=-1e6*gm*(d<r?(3-(d/r)**2)/(2*r):1/d);
      phi+=pot;g=add(g,vec);
      return {name,d,g:vec,phi:pot,inside:d<r};
    });
    return {parts,g,phi};
  }
  function calc(s){
    const pos=positions(s.ms),pair=geometry(s,pos);
    const p=s.follow?pair.points[s.follow-1]:add(pos[s.origin],s.xyz);
    return {pos,pair,p,...field(s,pos,p)};
  }
  function defaults(){
    return {revision:'solar-1',ms:O.defaults().ms,step:21600,active:names.slice(),a:'Earth',b:'Moon',follow:1,
      origin:'Earth',xyz:[0,0,0],scope:'pair',view:'well',show:true,free:true};
  }
  function validate(s){
    const has=x=>typeof x==='string'&&Object.hasOwn(bodies,x);
    if(s?.revision!=='solar-1'||!Array.isArray(s.active)||!s.active.length||s.active.length>names.length||
      new Set(s.active).size!==s.active.length||!s.active.every(has)||!has(s.a)||!has(s.b)||!has(s.origin)||
      bodies[s.a].gm<=bodies[s.b].gm||!Number.isInteger(s.follow)||s.follow<0||s.follow>5||
      !Number.isInteger(s.ms)||s.ms<O.min||s.ms>O.max||s.ms%1000||![60,3600,21600,86400,604800,2592000].includes(s.step)||
      !['pair','secondary','inner','outer','probe'].includes(s.scope)||!['well','map'].includes(s.view)||typeof s.show!=='boolean'||typeof s.free!=='boolean'||
      !Array.isArray(s.xyz)||s.xyz.length!==3||!s.xyz.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e13))
      throw Error('Invalid solar system observation.');
  }
  return {names,planets,bodies,positions,roots,geometry,field,calc,defaults,validate,unit,dot,cross};
})();
if(typeof module==='object')module.exports=Solar;
