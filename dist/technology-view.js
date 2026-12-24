'use strict';
function TechnologyView(add,num,table,csv){
 const T=Technology,$=k=>document.getElementById('tech-'+k);
 const host=$('options'),pick=$('select'),edit=$('edit');
 for(const g of T.groups){
  const el=add(add(pick,'label',{clock:'Clock',orbit:'Orbit reconstruction',receiver:'AFS receiver'}[g]),'select');
  el.id='tech-'+g;
  for(const [id,[label]] of Object.entries(T.catalog[g]))el.append(new Option(label,id));
  el.append(new Option('Custom','custom'));
  el.onchange=()=>{
   if(el.value==='custom'){edit.parentElement.open=true;return;}
   for(const [k,v] of Object.entries(T.catalog[g][el.value][1]))$(k).value=v;
  };
 }
 for(const [k,[label,min,max]] of Object.entries(T.fields)){
  const el=add(add(edit,'label',label),'input');
  Object.assign(el,{id:'tech-'+k,type:'number',min,max,step:'any',required:true});
  const group=T.groups.find(g=>Object.values(T.catalog[g]).some(([,p])=>k in p));
  el.oninput=()=>{if(group)$(group).value='custom';};
  el.oninvalid=()=>{edit.parentElement.open=true;};
 }
 const references=$('sources');
 for(const [title,url,note] of Object.values(T.sources)){
  const p=add(references,'p');
  Object.assign(add(p,'a',title),{href:url,target:'_blank',rel:'noopener noreferrer'});
  p.append(' · '+note);
 }
 function fill(t){
  host.disabled=host.hidden=!t;
  if(t)for(const k of [...T.groups,...T.names])$(k).value=t[k];
 }
 function read(){
  if(host.disabled)return {};
  return {technology:Object.fromEntries([...T.groups,...T.names].map(k=>[k,T.names.includes(k)?+$(k).value:$(k).value]))};
 }
 $('restore').onclick=()=>{fill(T.defaults);host.dispatchEvent(new Event('input',{bubbles:true}));};
 $('design').onclick=()=>{
  const map={};
  for(const [key,id] of Object.entries({adev_1s:'pc-adev',adev_1h_floor:'es-floor',radial_mm:'es-orbit',radial_white_mm:'pc-radial',speed_um_s:'es-speed',speed_white_um_s:'pc-velocity',code_um:'pc-afs',phase_um:'cp-phase'}))map[key]=Number(document.getElementById(id).value);
  for(const [i,key] of T.names.entries()){
   const factor=document.getElementById('rq-'+['clock','floor','radial','radial','speed','speed','ranging','ranging'][i]);
   map[key]/=Number(factor.value);
  }
  map.code_um*=1000;map.phase_um*=Carrier.wavelength;
  fill({...map,clock:'custom',orbit:'custom',receiver:'custom'});
  edit.parentElement.open=true;host.dispatchEvent(new Event('input',{bubbles:true}));
 };
 function render(parent,b,m,power,button){
  const d=b.technology,a=b.arc;
  const panel=add(parent,'section');panel.id='tech-report';
  const z=x=>num(x,4)+'σ';
  add(panel,'h4','Can these technologies isolate gravity?');
  const cards=add(panel,'div');cards.className='cp-cards';
  for(const [name,value] of [['Selected combination',z(a.technology_z)],['With perfect clocks and orbits',z(a.receiver_ceiling_z)],['Design candidate',z(a.candidate_z)],[power+'% power requires',z(m.target)]])
    add(add(cards,'div',name),'strong',value);
  const hit=a.technology_z>=m.target?'Reaches the power target':a.technology_z>=5?'Reaches expected 5σ':'Below expected 5σ';
  const msg=add(panel,'p',hit+' for this stretch. '+(a.receiver_ceiling_z<5?'Even eliminating clock and orbit noise would leave the selected receiver below 5σ.':a.technology_z<5?'Receiver precision alone is sufficient with ideal clocks and orbits. Check the other errors below.':'Confirm the noise assumptions and uninterrupted tracking before interpreting this forecast.'));
  msg.id='tech-conclusion';
  add(panel,'p','Each component row changes only the named inputs of the design candidate. Clock rows replace the 1 s coefficient, orbit rows replace correlated radial error and receiver rows replace code and phase together.');
  const bars=add(panel,'div');bars.className='tech-bars';
  const max=Math.max(m.target,...d.rows.map(r=>r.expected_z));
  const pct=v=>100*Math.log1p(v)/Math.log1p(max);
  for(const r of d.rows){
   const line=add(bars,'div');line.className='tech-bar';
   add(line,'span',r.label);
   const box=add(line,'div');
   const bar=add(box,'progress');bar.max=100;bar.value=pct(r.expected_z);bar.setAttribute('aria-hidden','true');
   const marker=add(box,'i');marker.style.left=pct(5)+'%';
   add(line,'strong',z(r.expected_z));
   add(line,'small',r.meets_target?'Target met':r.meets_5?'5σ only':'Below 5σ');
   if(r.meets_5)line.classList.add('tech-hit');
  }
  add(panel,'p','The gold mark shows expected 5σ. Bars use log(1 + expected σ) to show wide differences. The selected combination is a forecast using the entered uncertainties.');
  add(panel,'h4','How much margin does each component have?');
  const show=(v,s)=>v==null?'Unresolved':(s==='at least'?'≥ ':'')+num(v,5);
  table(panel,['One input at a time','Selected','Design','5σ limit',power+'% limit','Selected / target'],d.limits.map(r=>[T.fields[r.field][0],num(r.selected,5),num(r.design,5),show(r.limit_5,r.status_5),show(r.limit_target,r.status_target),r.ratio==null?'—':num(r.ratio)+'×']));
  add(panel,'p','Ratios above 1 exceed the target. Each limit varies just one input with all others at design values. The grouped limits below move paired errors together. A ≥ sign marks the scan maximum. Unresolved means the lowest tested error was insufficient.');
  add(panel,'p',d.assumptions);
  button('technologies','Technology CSV',()=>csv('technologies',d.rows));
  button('margins','Component limits CSV',()=>csv('component-limits',d.limits));
 }
 return {fill,read,render};
}
