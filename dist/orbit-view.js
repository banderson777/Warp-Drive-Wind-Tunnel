'use strict';
const OrbitView=(()=>{
  const O=Orbits,R=OrbitRender,$=key=>document.getElementById('orb-'+key);
  const iso=ms=>new Date(ms).toISOString().slice(0,19),utc=ms=>iso(ms).replace('T',' ')+' UTC';
  const fmt=(v,n=6)=>v===0?'0':Math.abs(v)<.0001||Math.abs(v)>=1e7?v.toExponential(n-1):Number(v.toPrecision(n)).toString();
  const km=v=>Math.round(v).toLocaleString('en-US')+' km',coords=['x','y','z'];
  const summary=s=>utc(s.ms)+' · '+O.names[s.origin]+' · '+fmt(O.norm(O.measure(s).g))+' m/s²';
  let s=O.defaults(),timer=0,raf=0,rows=[],start=0,index=0,cache='',picks={},invalid=false;
  function stop(){clearTimeout(timer);timer=0;$('play').textContent='Play orbits';}
  function series(){
    const key=[s.origin,...s.xyz,s.step].join(),dt=s.step*1000;
    index=(s.ms-start)/dt;
    if(key!==cache||index<0||index>120||!Number.isInteger(index)){
      start=s.ms-Math.min(60,Math.floor((s.ms-O.min)/dt))*dt;
      if(start+120*dt>O.max)start=s.ms-(120-Math.floor((O.max-s.ms)/dt))*dt;
      index=(s.ms-start)/dt;
      rows=Array.from({length:121},(_,i)=>O.measure({...s,ms:start+i*dt}));
      cache=key;
    }
  }
  function clock(){
    const [date,time]=iso(s.ms).split('T');
    $('date').value=date;$('time').value=time;$('utc').textContent=utc(s.ms);
    $('prev').disabled=s.ms-s.step*1000<O.min;$('next').disabled=s.ms+s.step*1000>O.max;
    $('play').disabled=$('next').disabled;
  }
  function controls(){
    clock();$('origin').value=s.origin;$('step').value=s.step;$('focus').value=s.focus;$('metric').value=s.metric;
    $('inputs').hidden=s.origin>=4;
    $('line-control').hidden=s.origin!==5;
    if(s.origin===5){$('fraction').value=s.xyz[0];$('percentage').textContent=s.xyz[0]+'%';}
    const geo=s.origin===3;
    coords.forEach((k,i)=>{
      const input=$(k);
      input.previousElementSibling.textContent=geo?['Latitude · °N','Longitude · °E','Altitude · km'][i]:k.toUpperCase()+' · km';
      input.max=geo?[90,180,1e12][i]:1e12;input.min=geo?[-90,-180,0][i]:-1e12;
      input.value=s.xyz[i];
    });
    $('frame').textContent=geo?'Geocentric latitude and east longitude on a rotating spherical Earth.':
      s.origin===5?'Earth’s center is 0% and the Moon’s center is 100%.':
      s.origin===4?'Tracks the point halfway between the two centers. Click either plot to move the probe.':
      'Offsets from '+O.names[s.origin]+' in km along J2000 ecliptic axes. Z is north of the orbital plane.';
  }
  function add(el,tag,txt){const n=document.createElement(tag);n.textContent=txt;el.append(n);return n;}
  function readings(m){
    const r=$('readings'),t=$('data');r.replaceChildren();t.replaceChildren();
    for(const [k,v] of [['Combined |g|',O.norm(m.g)],['Earth-relative |g|',O.norm(m.relative)],['Tidal |Δg|',O.norm(m.tide)],['Total Φ',m.phi]]){
      const a=add(r,'div',k);add(a,'strong',fmt(v,7));add(a,'span',k==='Total Φ'?'J/kg':'m/s²');
    }
    function row(title,d,g,phi){
      const tr=add(t,'tr','');add(tr,'th',title);
      for(const v of [d,...g,O.norm(g),phi])add(tr,'td',v==null?'—':fmt(v,7));
    }
    m.parts.forEach((v,i)=>row(O.bodies[i].name,v.d,v.g,v.phi));
    row('Total',null,m.g,m.phi);row('Earth-relative',null,m.relative,null);row('Tidal',null,m.tide,null);
    const where=m.parts.findIndex(t=>t.inside);
    $('location').textContent='Probe · Earth XYZ ('+m.p.map(v=>fmt(v,9)).join(', ')+') km'+
      (where<0?'':' · Inside '+O.names[where]+' · uniform-density approximation');
    const box=$('distances');box.replaceChildren();
    for(const [i,j] of [[0,1],[0,2],[1,2]]){
      const n=add(box,'div',O.names[i]+' – '+O.names[j]);add(n,'strong',km(O.norm(O.sub(m.pos[i],m.pos[j]))));
    }
  }
  function render(){
    raf=0;if($('lab').hidden)return;
    series();const m=rows[index];
    for(const k of ['well','map','relative','total','tide'])$(k).setAttribute('aria-pressed',s.view===k||s.layer===k);
    for(const id of ['local','solar'])picks[id]=R.draw($(id),s,m,id==='solar');
    R.profile($('profile'),s,m);
    $('caption').textContent=({relative:'Local field in free fall with Earth. The shared pull of the Sun and Moon is removed.',
      total:'All three potentials added. The Sun’s slope dominates the Earth–Moon view.',
      tide:'Differential lunar and solar field relative to Earth’s center. Earth’s own pull is excluded.'})[s.layer]+
      ' Click to measure at the current Z. Gold marks deeper potential. Each plot rescales its relief. Dashed paths show recent orbits.';
    readings(m);
    $('scrub').value=index;$('scrub').setAttribute('aria-valuetext',utc(s.ms));
    $('range').replaceChildren();for(const i of [0,120])add($('range'),'span',utc(start+i*s.step*1000).slice(0,16));
    R.chart($('chart'),rows.map(v=>s.metric==='phi'?v.phi:O.norm(v[s.metric])),index,x=>fmt(x,5));
  }
  function schedule(){if(!raf&&!$('lab').hidden)raf=requestAnimationFrame(render);}
  function error(msg=''){
    invalid=!!msg;$('error').textContent=msg;
    for(const k of ['log','json','csv','field','cite'])$(k).disabled=invalid;
  }
  function restore(run){
    O.validate(run);stop();s={...run,xyz:run.xyz.slice()};cache='';
    if(s.windowStart!==undefined){
      start=s.windowStart;delete s.windowStart;
      rows=Array.from({length:121},(_,i)=>O.measure({...s,ms:start+i*s.step*1000}));
      cache=[s.origin,...s.xyz,s.step].join();
    }
    error();controls();schedule();
  }
  function move(ms){
    if(ms<O.min||ms>O.max)return stop();
    s.ms=ms;clock();schedule();
  }
  function validateInputs(){
    stop();
    const dt=$('date').value+'T'+$('time').value+'Z';
    const next={...s,ms:Date.parse(dt),xyz:coords.map(k=>$(k).valueAsNumber)};
    try{O.validate(next);}catch{
      error('Showing the last valid reading. Enter a date in 1900–2100 and check coordinate ranges.');return;
    }
    s=next;error();cache='';$('utc').textContent=utc(s.ms);
    $('prev').disabled=s.ms-s.step*1000<O.min;$('play').disabled=$('next').disabled=s.ms+s.step*1000>O.max;
    schedule();
  }
  for(const k of [...coords,'date','time'])$(k).oninput=validateInputs;
  $('origin').onchange=()=>{
    const origin=+$('origin').value,m=O.measure(s);
    const xyz=origin===5?[50,0,0]:origin===3||origin===4?[0,0,0]:O.sub(m.p,m.pos[origin]);
    restore({...s,origin,xyz});
  };
  $('focus').onchange=()=>{s.focus=$('focus').value;schedule();};
  const track=percent=>restore({...s,origin:5,xyz:[percent,0,0]});
  $('fraction').oninput=()=>track(+$('fraction').value);
  $('profile').onclick=e=>{
    const w=$('profile').width;
    const x=(e.offsetX*w/$('profile').clientWidth-94)/(w-114);
    track(Math.round((Math.min(1,Math.max(0,x))*130-15)*10)/10);
  };
  $('step').onchange=()=>restore({...s,step:+$('step').value});
  $('metric').onchange=()=>{s.metric=$('metric').value;schedule();};
  for(const k of ['well','map'])$(k).onclick=()=>{s.view=k;schedule();};
  for(const k of ['relative','total','tide'])$(k).onclick=()=>{s.layer=k;schedule();};
  $('eclipse').onclick=()=>restore({...s,ms:Date.UTC(2024,3,8,18)});
  $('now').onclick=()=>restore({...s,ms:O.defaults().ms});
  $('reset').onclick=()=>restore(O.defaults());
  function step(n){if(invalid)return;move(s.ms+n*s.step*1000);}
  $('prev').onclick=()=>{stop();step(-1);};$('next').onclick=()=>{stop();step(1);};
  function tick(){
    if(document.hidden||$('lab').hidden||invalid||s.ms+s.step*1000>O.max)return stop();
    step(1);timer=setTimeout(tick,180);
  }
  $('play').onclick=()=>{if(timer)return stop();$('play').textContent='Pause';tick();};
  function scrub(i){stop();if(!invalid)move(start+i*s.step*1000);}
  $('scrub').oninput=()=>scrub(+$('scrub').value);
  $('chart').onclick=e=>{
    const w=$('chart').width;
    scrub(Math.round(Math.min(1,Math.max(0,(e.offsetX*w/$('chart').clientWidth-184)/(w-204)))*120));
  };
  for(const id of ['local','solar'])$(id).onclick=e=>{
    stop();if(raf){cancelAnimationFrame(raf);render();}
    const c=$(id),p=picks[id](e.offsetX/c.clientWidth,e.offsetY/c.clientHeight);
    if(!p)return;
    const origin=id==='solar'?2:s.focus==='moon'?1:0;
    const xyz=O.sub(p,rows[index].pos[origin]).map(v=>+v.toFixed(6));
    restore({...s,origin,xyz});
  };
  $('link').onclick=()=>{$('mode').click();$('lab').scrollIntoView();};
  $('mode').addEventListener('click',schedule);
  new ResizeObserver(schedule).observe($('views'));
  new MutationObserver(()=>{if($('lab').hidden)stop();}).observe($('lab'),{attributes:true,attributeFilter:['hidden']});
  byId('rn-open').addEventListener('click',stop);
  $('log').onclick=()=>byId('rn-open').click();
  $('cite').onclick=()=>{stop();ResearchNotebook.cite('Astronomy Engine 2.1.19 · https://github.com/cosinekitty/astronomy · JPL gravitational parameters · https://ssd.jpl.nasa.gov/astro_par.html');};
  const download=(suffix,data,mime='text/csv')=>EHTView.download('orbit-'+iso(s.ms).replaceAll(':','')+'-'+suffix,data,mime);
  function snapshot(){
    if(invalid)throw Error('Invalid probe.');
    series();return {...s,xyz:s.xyz.slice(),windowStart:start};
  }
  $('json').onclick=()=>{
    stop();series();
    const record={format:'orbital-gravity-v1',settings:snapshot(),frame:O.names[s.origin],constants:O.bodies,
      ephemeris:'Astronomy Engine 2.1.19',axes:'J2000 ecliptic, Earth-centered',
      units:{pos:'Earth, Moon, Sun XYZ km',p:'probe XYZ km',d:'km',gm:'km³/s²',r:'km',g:'m/s²',phi:'J/kg',relative:'m/s²',tide:'m/s²'},
      method:[...$('method').querySelectorAll('p')].map(el=>el.textContent),measurement:rows[index],series:rows};
    download('analysis.json',JSON.stringify(record,null,2),'application/json');
  };
  $('csv').onclick=()=>{
    stop();series();
    const vec=key=>['x','y','z'].map(k=>key+'_'+k+'_m_s2');
    const cols=['utc','frame','earth_x_km','earth_y_km','earth_z_km',...vec('total'),'total_m_s2','phi_J_kg',...vec('relative'),...vec('tide'),'tide_m_s2'];
    for(const {name} of O.bodies)cols.push(name+'_km',...vec(name),name+'_phi_J_kg');
    const data=rows.map(m=>[m.utc,O.names[s.origin],...m.p,...m.g,O.norm(m.g),m.phi,...m.relative,...m.tide,O.norm(m.tide),
      ...m.parts.flatMap(t=>[t.d,...t.g,t.phi])].join(','));
    download('series.csv',[cols.join(','),...data].join('\r\n'));
  };
  $('field').onclick=()=>{
    stop();series();const m=rows[index],{center,half}=R.bounds(s,m),F=O.surface(m.pos,s.layer);
    const lines=['utc,layer,earth_x_km,earth_y_km,earth_z_km,display_phi_J_kg,gx_m_s2,gy_m_s2,gz_m_s2'];
    for(let j=0;j<=100;j++)for(let i=0;i<=100;i++){
      const p=[center[0]+(i-50)*half/50,center[1]+(50-j)*half/50,m.p[2]];
      const v=O.measure({...s,origin:0,xyz:p},m.pos);
      lines.push([m.utc,s.layer,...p,F(...p),...(s.layer==='total'?v.g:v[s.layer])].join(','));
    }
    download('field.csv',lines.join('\r\n'));
  };
  restore(s);
  if(location.hash==='#orbital-wells')$('lab').scrollIntoView();
  return {snapshot,restore,summary};
})();
