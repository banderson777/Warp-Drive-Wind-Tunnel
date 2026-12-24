'use strict';
const GravityView=(()=>{
  const G=Gravity,D=GravityRender,$=id=>document.getElementById('grav-'+id);
  const papers={
    moon:[
      ['Lemoine et al. · GRGM900C','https://doi.org/10.1002/2014GL060027','How the GRAIL orbiters measured the lunar gravity field.'],
      ['JPL · Lunar mass concentrations','https://www.jpl.nasa.gov/news/nasas-grail-mission-solves-mystery-of-moons-surface-gravity/','Look for the excess inward pull over the Crisium basin and the surrounding rings.'],
      ['NASA Goddard · Lunar tidal response','https://pgda.gsfc.nasa.gov/products/96','Frequency-dependent Love numbers from GRAIL and LRO tracking.']
    ],
    earth:[
      ['Ries et al. · GGM05C','https://doi.org/10.5880/icgem.2016.002','Reference gravity field combining satellite and terrestrial data.'],
      ['NASA GSFC · Time-variable gravity','https://earth.gsfc.nasa.gov/geo/data/slr','Weekly laser-ranging solutions from Loomis and Rachlin. This view uses complete degrees two to five.'],
      ['Loomis et al. · Laser ranging and GRACE','https://doi.org/10.1029/2019GL085488','Why low-degree gravity estimates matter for measuring changes in ice mass.']
    ],
    mars:[
      ['Genova et al. · GMM-3','https://pgda.gsfc.nasa.gov/products/57','Gravity from three orbiters. Compare volcanic features with seasonal variations from changing polar caps.'],
      ['Mars · Internal structure and tides','https://doi.org/10.1002/2017JE005371','Compare plausible planetary response parameters with the fixed value used here.']
    ],
    mercury:[['Konopliv et al. · MESSENGER tracking','https://www.sciencedirect.com/science/article/pii/S0019103519302192','Gravity, spin and the tidal Love number. Compare the changing solar distance with the 3:2 spin resonance.']],
    venus:[
      ['Konopliv et al. · Magellan gravity','https://www.sciencedirect.com/science/article/pii/S0019103599960864','The full gravity solution extends to degree 180.'],
      ['Konopliv & Yoder · Venus tides','https://doi.org/10.1029/96GL01589','The adopted tidal response comes from radio tracking.']
    ],
    enceladus:[['Park et al. · Enceladus','https://doi.org/10.1029/2023JE008054','The static field uses case 2. The displayed time cycle is a hypothetical response.']],
    titan:[['Durante et al. · Titan after Cassini','https://doi.org/10.1016/j.icarus.2019.03.003','Low-degree gravity and a published estimate of the satellite’s response to Saturn.']]
  };
  const layerNames={regional:'Regional detail',full:'Full departures',time:'Time change'};
  const signed=(v,k=3)=>Math.abs(v)<1e-12?'0':(v>0?'+':'−')+Number(Math.abs(v).toPrecision(k));
  const deg=(n,pair)=>Math.abs(n)+'°'+(n===0?'':pair[n<0?0:1]);
  const latitude=n=>deg(n,'SN'),longitude=n=>deg(n,'WE');
  const fmtDay=day=>Number(day.toFixed(3))+' d';
  const stamp=(s,i=s.frame)=>{
    const frame=G.history(s.body)[i];return frame.date??fmtDay(frame.day);
  };
  const label=s=>G.models[s.body].name+' · '+layerNames[s.layer];
  const summary=s=>label(s)+' · '+latitude(s.lat)+' '+longitude(s.lon)+' · '+s.height+' km · '+stamp(s);
  let s=G.defaults(),playing=false,raf=0,timer,grid,gridKey,rows,rowsKey,limit,gain,scaleKey,peak;
  const entry=(parent,tag,str)=>{
    const n=document.createElement(tag);n.textContent=str;parent.append(n);return n;
  };
  const isEarth=()=>s.body==='earth';
  const reference=()=>G.models[s.body];
  function sources(){
    const b=reference(),p=G.forcing[s.body],box=$('papers');
    $('start').textContent=stamp(s,0);$('end').textContent=stamp(s,G.history(s.body).length-1);
    const extra=[
      ['Static coefficients · '+b.model,b.url,'Source file. Only the first '+b.L+' degrees are used here.'],
      isEarth()?['GSFC · Weekly coefficients',G.slr.url,'Version 3. The plotted subset covers 2023–2025.']:
        ['JPL · Orbit parameters',p.parent==='Sun'?'https://ssd.jpl.nasa.gov/planets/approx_pos.html':'https://ssd.jpl.nasa.gov/sats/elem/','Use ephemerides for dated predictions. This demonstration uses rounded constants.']
    ];
    box.replaceChildren();
    for(const [title,url,note] of [...papers[s.body],...extra]){
      const item=entry(box,'article',''),a=entry(item,'a',title);
      a.href=url;a.target='_blank';a.rel='noopener noreferrer';
      entry(item,'small',note);
      entry(item,'button','Cite in notebook').onclick=()=>{stop();ResearchNotebook.cite(title+' · '+url);};
    }
    if(['earth','enceladus','titan'].includes(s.body)){
      const credit=entry(box,'article','');
      entry(credit,'small',isEarth()?'GGM05C · Ries et al. (2016). Truncated and rounded for this display.':'Static data compiled by Mark Wieczorek. Converted to fully normalized harmonics and rounded.');
      const a=entry(credit,'a','CC BY 4.0');a.href='https://creativecommons.org/licenses/by/4.0/';a.target='_blank';a.rel='noopener noreferrer';
    }
    $('source').textContent=b.model+' · R = '+b.R.toLocaleString('en-US')+' km';
    $('kind').textContent=isEarth()?'Earth · Satellite laser ranging':'Simulated tide · '+p.parent+' on '+b.name;
    $('limit').textContent=isEarth()?'NASA GSFC · 157 weekly estimates from 1 Jan 2023 to 28 Dec 2025. Overlapping 28-day solutions show broad changes relative to the period mean. Consecutive estimates are correlated.':
      'One idealized '+p.days+'-day cycle relative to its mean. '+(s.body==='enceladus'?'The assumed k₂ = 0.01 is illustrative. ':'')+'The static field stays fixed. This is a simulation, not a dated observation.';
    $('model').textContent=isEarth()?'Time change uses only the weekly degree 2–5 GSFC coefficients, minus their 157-epoch mean. The extra degree 6, order 1 pair is omitted. This is an independent time series, separate from the GGM05C static field. No local source attribution or uncertainty propagation is implied.':
      'Induced potential = −k₂ GMₚ R² P₂(cos ψ) (R/r)³ / d³, with k₂ = '+p.k2+', GMₚ = '+p.gm+' km³/s², a = '+p.a+' km and e = '+p.e+'. The angle ψ is measured from the direction to '+p.parent+'. '+
      (p.e?'Day zero is periapsis. A Kepler ellipse gives the separation d and apparent longitude for '+(s.body==='mercury'?'3:2 spin.':'synchronous spin.'):'The Sun passes longitude zero at day zero. The circular orbit approximation uses a half solar day for the quadrupole cycle.')+
      ' The cycle mean is removed. This model omits direct external gravity, lag, obliquity, surface motion and other forcing bodies.';
  }
  function updateGrid(){
    const f=G.field(s),time=s.layer==='time';
    const key=[s.body,s.height,s.layer,f.L].join(),current=key+(time?'/'+s.frame:'');
    if(current!==gridKey){grid=G.grid(f);gridKey=current;}
    if(scaleKey!==key){
      scaleKey=key;
      if(!time){
        const mag=grid.values.map(Math.abs).sort();
        limit=mag[Math.floor(.98*mag.length)];
        peak=Math.max(...grid.potentials.map(Math.abs));
      }else{
        // One color and relief calibration for all epochs, even when scrubbing backwards.
        limit=peak=0;
        G.history(s.body).forEach((_,i)=>{
          const coarse=G.grid(G.field(s,'time',i),36,19);
          for(const v of coarse.values)limit=Math.max(limit,Math.abs(v));
          for(const v of coarse.potentials)peak=Math.max(peak,Math.abs(v));
        });
      }
    }
    gain=Math.round(.25*s.gain/100*1e6*f.gm/f.r/peak);
    return f;
  }
  function render(){
    raf=0;if($('lab').hidden)return;
    const b=reference(),f=updateGrid(),time=s.layer==='time',probe=G.probe(s);
    const unit=time?'µGal':'mGal',factor=time?1e8:1e5;
    $('title').textContent=b.name+' gravity well';
    for(const k of ['regional','full','time','globe','map'])$(k).setAttribute('aria-pressed',k===s.view||k===s.layer);
    $('description').textContent=time?(isEarth()?'Observed changes · GSFC weekly estimates, degrees 2–5.':'Modeled changes · induced degree-two tide, with the cycle mean removed.')+' The color scale stays fixed during playback.':
      b.model+' · '+(s.layer==='regional'?'Degrees 3–'+f.L+' isolate detail beyond the broad degree-two field.':'Degrees 2–'+f.L+' show departures from a spherical body of equal mass.')+' Positive values mean stronger inward gravity.';
    $('left').textContent=(time?'Change in pull':'Radial departure')+' · '+unit;
    $('right').textContent='Potential well · '+latitude(s.lat)+' slice';
    $('low').textContent=signed(-limit*factor)+' '+unit;$('high').textContent=signed(limit*factor)+' '+unit;
    $('guide').textContent=(s.view==='globe'?'Drag the globe to rotate. Click to probe. ':'Click the map to probe. ')+
      'Drag the well to rotate its cutaway. Relief exaggerates potential variations only. '+(Math.abs(D.wrap(s.lon-s.yaw))>135?'Center probe to bring the marker into view.':'');
    $('height-val').textContent=s.height+' km';$('gain-val').textContent='×'+gain.toLocaleString('en-US');
    $('degree-val').textContent=s.degree;$('lat-val').textContent=latitude(s.lat);$('lon-val').textContent=longitude(s.lon);
    $('degree').disabled=time||b.L===3;
    D.globe($('field'),s,grid,limit);D.well($('well'),s,f,limit,gain);
    const readings=$('readings');readings.replaceChildren();
    for(const [k,v] of [['Static inward pull',probe.static_inward_m_s2.toPrecision(7)+' m/s²'],['Static potential',(probe.static_phi_J_kg/1e6).toPrecision(6)+' MJ/kg'],
      ['Selected Δg',signed(probe.shown_delta_g_m_s2*factor,5)+' '+unit],['Selected ΔΦ',signed(probe.shown_delta_phi_J_kg,5)+' J/kg']]){
      entry(entry(readings,'span',k),'strong',v);
    }
    const key=[s.body,s.lat,s.lon,s.height].join();
    if(key!==rowsKey){rows=G.series(s);rowsKey=key;}
    const global=s.trace==='global',values=rows.map(r=>global?r.rms:r.g);
    const format=(v,k=3)=>global?Number((v*1e8).toPrecision(k)):signed(v*1e8,k);
    $('probe').setAttribute('aria-pressed',!global);$('global').setAttribute('aria-pressed',global);
    $('series').setAttribute('aria-label',global?'Global root mean square change in gravity':'Change in gravity at probe');
    $('epoch').textContent=stamp(s)+' · '+format(values[s.frame],4)+' µGal';
    D.chart($('series'),values,s.frame,format,global);
    $('frame').value=s.frame;$('frame').setAttribute('aria-valuetext',stamp(s));
  }
  function schedule(){if(!raf&&!$('lab').hidden)raf=requestAnimationFrame(render);}
  function sync(){
    $('degree').max=reference().L;$('frame').max=G.history(s.body).length-1;
    for(const k of ['body','height','gain','degree','lat','lon','frame'])$(k).value=s[k];
    $('field').setAttribute('aria-label',(s.view==='map'?'Flat gravity map':'Gravity globe')+'. Click to probe or use the arrow keys.');
    schedule();
  }
  function stop(){
    playing=false;clearTimeout(timer);$('play').textContent='Play changes';
  }
  function step(n){
    const count=G.history(s.body).length;s.frame=(n+count)%count;s.layer='time';schedule();
  }
  function tick(){
    if(!playing||$('lab').hidden||document.hidden)return stop();
    if(isEarth()&&s.frame===G.history(s.body).length-1)return stop();
    step(s.frame+1);timer=setTimeout(tick,110);
  }
  function center(){s.yaw=s.lon;s.pitch=Math.min(85,Math.max(-85,s.lat));sync();}
  function restore(run){
    G.validate(run);stop();s={...run};sources();sync();
  }
  function example(id,featured){
    const next=G.defaults(id);
    if(featured){
      if(id==='earth')Object.assign(next,{lat:72,lon:-42,yaw:-42,pitch:55,layer:'time'});
      if(id==='mars')Object.assign(next,{lat:19,lon:-134,yaw:-134,pitch:10});
      if(id==='titan')next.layer='time';
    }
    restore(next);$('mode').click();byId('observatory').scrollIntoView();
  }
  for(const [k,b] of Object.entries(G.models))$('body').add(new Option(b.name,k));
  for(const button of document.querySelectorAll('[data-gravity]'))
    button.onclick=()=>example(button.dataset.gravity,$('examples').contains(button));
  $('body').onchange=()=>{
    const next=G.defaults($('body').value);
    if(s.layer==='time')next.layer='time';
    next.view=s.view;next.trace=s.trace;restore(next);
  };
  for(const k of ['height','gain','degree','lat','lon'])$(k).oninput=()=>{s[k]=$(k).valueAsNumber;schedule();};
  for(const k of Object.keys(layerNames))$(k).onclick=()=>{stop();s.layer=k;schedule();};
  for(const k of ['globe','map'])$(k).onclick=()=>{s.view=k;sync();};
  for(const k of ['probe','global'])$(k).onclick=()=>{s.trace=k;s.layer='time';schedule();};
  $('center').onclick=center;$('reset').onclick=()=>restore(G.defaults(s.body));
  $('frame').oninput=()=>{stop();step($('frame').valueAsNumber);};
  $('back').onclick=()=>{stop();step(s.frame-1);};$('next').onclick=()=>{stop();step(s.frame+1);};
  $('play').onclick=()=>{
    if(playing)return stop();
    playing=true;$('play').textContent='Pause';
    step(isEarth()&&s.frame===G.history(s.body).length-1?0:s.frame);timer=setTimeout(tick,110);
  };
  $('series').onclick=e=>{
    const c=$('series'),frac=(e.offsetX/c.clientWidth*c.width-128)/(c.width-150);
    stop();step(Math.round(Math.max(0,Math.min(1,frac))*(rows.length-1)));
  };
  for(const key of ['well','field']){
    const c=$(key);let drag;
    c.onpointerdown=e=>{
      drag={x:e.clientX,y:e.clientY,yaw:s.yaw,pitch:s.pitch,moved:false};c.setPointerCapture(e.pointerId);
    };
    c.onlostpointercapture=()=>{drag=null;};
    c.onpointermove=e=>{
      if(!drag||key==='field'&&s.view==='map')return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)<4&&!drag.moved)return;
      drag.moved=true;s.yaw=D.wrap(Math.round(drag.yaw-dx*220/c.clientWidth));
      if(key==='field')s.pitch=Math.max(-85,Math.min(85,Math.round(drag.pitch+dy*180/c.clientHeight)));
      schedule();
    };
    c.onpointerup=e=>{
      if(key!=='field'||!drag||drag.moved)return;
      const b=c.getBoundingClientRect(),loc=D.location(s,(e.clientX-b.left)*800/b.width,(e.clientY-b.top)*636/b.height);
      if(loc){s.lat=Math.round(loc[0]);s.lon=Math.round(loc[1]);sync();}
    };
    c.onkeydown=e=>{
      const d={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,5],ArrowDown:[0,-5]}[e.key];
      if(!d)return;
      e.preventDefault();
      if(key==='field'){s.lon=D.wrap(s.lon+d[0]);s.lat=Math.max(-90,Math.min(90,s.lat+d[1]));center();}
      else{s.yaw=D.wrap(s.yaw+d[0]+d[1]);schedule();}
    };
  }
  $('mode').addEventListener('click',schedule);
  new ResizeObserver(schedule).observe($('scene'));
  new MutationObserver(()=>{if($('lab').hidden)stop();}).observe($('lab'),{attributes:true,attributeFilter:['hidden']});
  byId('rn-open').addEventListener('click',stop);
  $('log').onclick=()=>byId('rn-open').click();
  const download=(name,value,type)=>EHTView.download(s.body+'-'+name,value,type);
  $('export').onclick=()=>{
    stop();updateGrid();
    const out=['latitude_deg,east_deg,radius_km,layer,degree_max,epoch,delta_g_m_s2,delta_phi_J_kg'];
    const {w,h,values,potentials}=grid;
    const f=G.field(s);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const k=j*w+i;
      out.push([90-j*180/(h-1),i*360/w-180,f.r,s.layer,f.L,s.layer==='time'?stamp(s):'static',values[k],potentials[k]].join(','));
    }
    download('gravity-grid.csv',out.join('\r\n'),'text/csv');
  };
  $('trace').onclick=()=>{
    stop();
    const head=(isEarth()?'observation_midpoint':'simulated_day')+',latitude_deg,east_deg,altitude_km,delta_g_m_s2,delta_phi_J_kg,global_rms_delta_g_m_s2';
    download('gravity-series.csv',[head,...G.series(s).map(r=>[r.epoch,s.lat,s.lon,s.height,r.g,r.phi,r.rms].join(','))].join('\r\n'),'text/csv');
  };
  $('json').onclick=()=>{
    stop();updateGrid();
    const {name,model,gm,R,url}=reference();
    const result={format:'gravity-analysis-v1',settings:s,name,model,gm_km3_s2:gm,referenceRadius_km:R,url,
      timeSource:isEarth()?{url:G.slr.url,version:G.slr.version}:G.forcing[s.body],method:$('model').textContent,
      display:{layer:label(s),limit_m_s2:limit,relief:gain},probe:G.probe(s),
      seriesUnits:{epoch:isEarth()?'ISO date':'simulated day',g:'delta m/s²',phi:'delta J/kg',rms:'global RMS delta m/s²'},series:G.series(s),papers:papers[s.body]};
    download('gravity.json',JSON.stringify(result,null,2),'application/json');
  };
  restore(s);
  if(location.hash==='#gravity-wells')$('lab').scrollIntoView();
  return {snapshot:()=>({...s}),restore,summary};
})();
