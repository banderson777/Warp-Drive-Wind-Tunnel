'use strict';
const AFSSpace=(()=>{
 const defaults={reach_km:15000,availability_pct:90,terminals:4,acquire_s:60,cal_mm:.25,common_mm:1};
 const limits={reach_km:[1,100000],availability_pct:[0,100],terminals:[1,6,1],acquire_s:[0,3600],cal_mm:[0,1000],common_mm:[0,10000]};
 function validate(p){
  if(!p||Object.keys(p).length!==Object.keys(defaults).length)throw Error('Incomplete spacecraft ranging settings.');
  for(const [k,[a,b,int]] of Object.entries(limits)){
   const x=p[k];if(!Number.isFinite(x)||x<a||x>b||(int&&!Number.isInteger(x)))throw Error('Check '+k+' ('+a+' to '+b+').');
  }
  return p;
 }
 function preset(key,R,G){
  const {tracking,noise}=G.preset(key,R);
  Object.assign(tracking,{laser:'earth',laser_mm:25,return_pct:35,cross_mm:.5,spacing:60});
  return {tracking,noise,space:{...defaults}};
 }
 // Both endpoints must have a terminal. Prefer continuing links, then short links.
 // A failed return loses the observation but does not break pointing lock.
 function schedule(p,spacing,n,random){
  let locks=new Map();
  return rows=>{
   const ready=new Set(),busy=new Uint8Array(n),next=new Map();
   const visible=rows.filter(q=>q.kind===2&&q.distance<=p.reach_km);
   visible.sort((a,b)=>Number(locks.has(b.key))-Number(locks.has(a.key))||a.distance-b.distance);
   for(const q of visible){
    if(busy[q.j]>=p.terminals||busy[q.peer]>=p.terminals)continue;
    busy[q.j]++;busy[q.peer]++;
    const age=locks.has(q.key)?locks.get(q.key)+spacing:0;
    next.set(q.key,age);
    if(age>=p.acquire_s&&random.uniform()<p.availability_pct/100)ready.add(q.key);
   }
   locks=next;return ready;
  };
 }
 function technologies(custom){
  return [
   {id:'ka',title:'Ka radio',source:'Earth orbit',mm:50},
   {id:'code',title:'Optical code',source:'Optical bench',mm:20},
   {id:'opt5',title:'Optical 5 mm',source:'Design target',mm:5},
   {id:'opt1',title:'Optical 1 mm',source:'Design target',mm:1},
   {id:'opt01',title:'Optical 0.1 mm',source:'Design target',mm:.1},
   {id:'custom',title:'Custom optical',source:'User input',mm:custom}
  ];
 }
 // Pair absolute range noise across designs, while retaining a fixed calibration floor.
 function adjust(q,tech,p){
  if(q.kind!==2)return q;
  if(tech.id!=='ka'&&!q.optical)return null;
  const sigma=tech.mm*.001;
  return {...q,variance:sigma*sigma,values:Float64Array.from(q.base,(v,t)=>v+sigma*q.noise[t]+p.cal_mm*.001*q.calibration[t])};
 }
 function report(rows,links){
  const designs=rows.filter(s=>s.tech).map(s=>({
   id:s.tech.id,technology:s.tech.title,evidence:s.tech.source,range_mm:s.tech.mm,
   support:s.mask===2?'Spacecraft only':'Earth radio and laser',cross_ranges:s.tech.id==='ka'?links.cross:links.optical,
   ground_ranges:s.mask===2?0:links.ground,earth_laser_ranges:s.mask===2?0:links.laser,lunar_laser_ranges:0,
   ...s,tech:undefined
  }));
  for(const d of designs)delete d.tech;
  return {model:'afs-space-1',designs,links};
 }
 return {defaults,limits,validate,preset,schedule,technologies,adjust,report};
})();
if(typeof module==='object')module.exports=AFSSpace;
