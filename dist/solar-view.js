'use strict';
const SolarView=(()=>{
  const S=Solar,O=Orbits,R=OrbitRender,$=k=>document.getElementById('sol-'+k);
  const {norm,sub,scale,add,AU}=O,{unit,cross,dot,bodies,names}=S;
  const fmt=(v,n=6)=>v===0?'0':Math.abs(v)>=1e8||Math.abs(v)<1e-4?v.toExponential(n-1):Number(v.toPrecision(n)).toString();
  const iso=ms=>new Date(ms).toISOString().slice(0,19),utc=ms=>iso(ms).replace('T',' ')+' UTC';
  const summary=s=>utc(s.ms)+' · '+s.active.length+' sources · '+s.a+' / '+s.b+(s.follow?' · L'+s.follow:'');
  const el=(p,tag,t='')=>{const n=document.createElement(tag);n.textContent=t;p.append(n);return n;};
  const axes=['x','y','z'],checks={},sorted=names.slice().sort((a,b)=>bodies[b].gm-bodies[a].gm);
  let s=S.defaults(),m,raf=0,timer=0,invalid=false,pick;
  function draw(){
    const {a,b,w,d,mu,points}=m.pair,solar=['inner','outer'].includes(s.scope),close=s.scope==='secondary';
    const center=solar?[0,0,0]:close?b:s.scope==='probe'?m.p:a;
    const half=({pair:1.48*d,inner:1.85*AU,outer:52*AU,secondary:2.25*norm(sub(points[1],b)),probe:.025*d})[s.scope];
    const z=solar||s.scope==='probe'?[0,0,1]:w;
    const x=unit(cross(Math.abs(z[1])<.95?[0,1,0]:[1,0,0],z)),y=cross(z,x);
    const project3=p=>{const v=sub(p,center);return [dot(v,x),dot(v,y),dot(v,z)];};
    const field=s.active.map(name=>{
      const [u,v,t]=project3(m.pos[name]),{gm,r}=bodies[name];
      return {u,v,t2:t*t,r,k:1e6*gm};
    });
    const free=s.free&&!solar,g=free?S.field(s,m.pos,a).g:[0,0,0],gx=dot(g,x)*1000,gy=dot(g,y)*1000;
    const F=(u,v)=>{
      let val=u*gx+v*gy;
      for(let j=0;j<field.length;j++){
        const f=field[j],r=f.r,q=(u-f.u)**2+(v-f.v)**2+f.t2;
        val-=f.k*(q<r*r?(3-q/(r*r))/(2*r):1/Math.sqrt(q));
      }
      return val;
    };
    const canvas=$('scene'),{c,W,H,project,pick:grid,X}=R.surfacePlot(canvas,s.view==='well',false,half,0,0,0,F,144);
    const fs=Math.max(16,Math.min(29,Math.round(W*14/canvas.clientWidth))),labels=[],targets=[];
    const toXY=p=>project(...project3(p)),inside=p=>{const [u,v]=project3(p);return Math.max(Math.abs(u),Math.abs(v))<=half;};
    function title(i,j,name,color,dir=-1){
      const size=fs*(name.length*.58+.8),tx=Math.max(size/2,Math.min(W-size/2,i));
      for(const n of [dir,-dir,2*dir,-2*dir,3*dir,-3*dir,4*dir,-4*dir]){
        const ty=j+fs*.34+n*(fs+7);
        if(ty<fs||ty>H-fs-12||labels.some(([xx,yy,ww])=>Math.abs(tx-xx)<(size+ww)/2&&Math.abs(ty-yy)<fs+3))continue;
        if(Math.abs(n)>1)R.line(c,[[i,j],[tx,ty-fs*.35]],color+'a0',1);
        labels.push([tx,ty,size,name,color]);break;
      }
    }
    if(s.scope==='pair'){
      const ring=[];
      for(let k=0;k<=128;k++)ring.push(project(d*Math.cos(k*Math.PI/64),d*Math.sin(k*Math.PI/64)));
      c.setLineDash([7,7]);R.line(c,ring,'#c2eaf39e',2);c.setLineDash([]);
    }
    const isPair=n=>n===s.a||n===s.b;
    const visible=s.active.filter(n=>inside(m.pos[n])).sort((a,b)=>Number(isPair(b))-Number(isPair(a))||bodies[b].gm-bodies[a].gm);
    const dots=[];
    for(const name of visible){
      const [i,j]=toXY(m.pos[name]),body=bodies[name],r=isPair(name)?12:name==='Sun'?14:body.id?4:8;
      if(!isPair(name)&&dots.some(p=>Math.hypot(i-p[0],j-p[1])<r+p[2]))continue;
      dots.push([i,j,r]);
      const color=name==='Sun'?'#ffbf51':body.id?'#ebebff':name==='Mars'?'#ff9876':'#6ae0ff';
      c.shadowColor=color;c.shadowBlur=15;R.disc(c,i,j,r,color);c.shadowBlur=0;
      R.disc(c,i-r*.2,j-r*.25,r*.52,'#ffffff88');
      title(i,j,name,color);
    }
    if(s.show)points.forEach((p,k)=>{
      if(!inside(p))return;
      const [i,j]=toXY(p),col=s.follow===k+1?'#ffffff':'#ffd06e';
      R.disc(c,i,j,7,'#081225');R.disc(c,i,j,6,col,false);R.disc(c,i,j,2.5,col);
      title(i,j,'L'+(k+1),col,k%2?-1:1);targets.push([i,j,k+1]);
    });
    if(inside(m.p)){
      const [i,j]=toXY(m.p);
      R.disc(c,i,j,14,'#06121d',false);R.disc(c,i,j,12,'#ffffff',false);
      for(const [u,v] of [[0,1],[0,-1],[1,0],[-1,0]])R.line(c,[[i+u*10,j+v*10],[i+u*20,j+v*20]],'#ffffff',2);
    }
    for(const [i,j,,name,col] of labels)R.label(c,i,j,name,col,'center',fs);
    R.label(c,14,H-14,(half>1e7?fmt(2*half/AU,4)+' AU':Math.round(2*half).toLocaleString('en-US')+' km')+' across','#bdd5e8','left',fs);
    if(!inside(m.p))R.label(c,W-14,H-14,'Probe outside','#ffcf83','right',fs);
    $('caption').textContent=(free?'Potential in free fall with '+s.a+'. ':'Total potential. ')+
      (solar?'J2000 ecliptic plane. ':s.scope==='probe'?'Ecliptic slice through probe. ':close?'Pair plane near '+s.b+'. ':'Pair plane. Dashed circle shows the current separation. ')+
      'Gold marks deeper potential. Click a point to measure. '+(dots.length<visible.length?'Overlapping bodies share markers. ':'')+
      (!s.active.includes(s.a)||!s.active.includes(s.b)?'Reference pair includes an unchecked body. Its gravity is excluded. ':'')+
      (s.active.includes('Nereid')?'Nereid uses an estimated mass.':'');
    pick=(u,v)=>{
      const i=Math.floor(u*W),j=Math.floor(v*H),t=targets.find(([x,y])=>Math.hypot(i-x,j-y)<11);
      if(t)return track(t[2]);
      const h=grid[j*W+i];if(!Number.isFinite(h))return;
      const origin=solar?'Sun':close?s.b:s.a;
      const xyz=add(sub(center,m.pos[origin]),add(scale(x,X(i)),scale(y,h))).map(x=>+x.toFixed(6));
      restore({...s,origin,xyz,follow:0});
    };
  }
  function render(){
    raf=0;if($('lab').hidden)return;
    m=S.calc(s);draw();
    const t=$('results');t.replaceChildren();
    for(const [label,val,unit] of [['Combined |g|',norm(m.g),'m/s²'],['Total potential',m.phi,'J/kg'],['Pair separation',m.pair.d,'km']]){
      const box=el(t,'div',label);el(box,'strong',fmt(val,8));el(box,'span',unit);
    }
    const xyz=sub(m.p,m.pos[s.origin]);
    if(s.follow)axes.forEach((k,i)=>$(k).value=fmt(xyz[i],11));
    const inside=m.parts.find(v=>v.inside);
    $('location').textContent='Combined (X, Y, Z) · '+m.g.map(v=>fmt(v,7)).join(', ')+' m/s²'+(inside?' · Inside '+inside.name+' · uniform sphere':'');
    $('pair-title').textContent=s.a+' and '+s.b+' · XYZ from '+s.a;
    $('lrows').replaceChildren();$('rows').replaceChildren();
    m.pair.points.forEach((p,i)=>{
      const tr=el($('lrows'),'tr'),btn=el(el(tr,'th'),'button','L'+(i+1));
      btn.setAttribute('aria-pressed',s.follow===i+1);btn.onclick=()=>track(i+1);
      for(const val of [norm(sub(p,m.pair.a)),norm(sub(p,m.pair.b)),...sub(p,m.pair.a)])el(tr,'td',fmt(val,9));
    });
    $('contributions').textContent='Individual contributions · '+s.active.length+' sources';
    for(const {name,d,g,phi} of m.parts){
      const tr=el($('rows'),'tr');el(tr,'th',name);
      for(const val of [d,...g,phi])el(tr,'td',fmt(val));
    }
  }
  function schedule(){if(!raf&&!$('lab').hidden)raf=requestAnimationFrame(render);}
  function stop(){clearTimeout(timer);timer=0;$('play').textContent='Play orbits';}
  function clock(){
    const [d,t]=iso(s.ms).split('T');$('date').value=d;$('time').value=t;
    $('utc').textContent=utc(s.ms);
    $('back').disabled=s.ms-s.step*1000<O.min;$('next').disabled=$('play').disabled=s.ms+s.step*1000>O.max;
  }
  function error(msg=''){
    invalid=!!msg;$('error').textContent=msg;
    for(const k of ['json','csv','lcsv','log'])$(k).disabled=invalid;
    $('utc').textContent=invalid?'Invalid input · last reading shown':utc(s.ms);
  }
  function restore(run){
    S.validate(run);stop();s=structuredClone(run);error();clock();
    $('count').textContent=s.active.length+' / '+names.length;
    for(const n of names){checks[n].checked=s.active.includes(n);checks[n].disabled=s.active.length===1&&checks[n].checked;}
    $('warn').textContent=s.active.length===1?'Check another source before removing the last one.':'';
    for(const k of ['origin','scope','a','step','follow'])$(k).value=s[k];
    $('b').replaceChildren();
    for(const name of names)if(bodies[name].gm<bodies[s.a].gm)$('b').add(new Option(name,name));
    $('b').value=s.b;
    for(const k of ['free','show'])$(k).checked=s[k];
    $('free').disabled=['inner','outer'].includes(s.scope);
    $('include').hidden=s.active.includes(s.a)&&s.active.includes(s.b);
    for(const k of ['well','map'])$(k).setAttribute('aria-pressed',s.view===k);
    axes.forEach((k,i)=>{$(k).disabled=!!s.follow;$(k).value=s.xyz[i];});
    schedule();
  }
  function track(i){restore({...s,follow:i,show:true,origin:s.a,scope:i<=2&&s.scope==='secondary'?'secondary':'pair'});}
  function sources(active){restore({...s,active});}
  function checkbox(parent,name){
    const label=el(parent,'label'),input=el(label,'input');input.type='checkbox';checks[name]=input;
    label.append(name);input.onchange=()=>sources(names.filter(n=>checks[n].checked));
  }
  for(const n of ['Sun',...S.planets,'Pluto']){
    const row=el($('list'),'div');checkbox(row,n);
    const satellites=names.filter(m=>bodies[m].id&&bodies[m].parent===n);
    if(satellites.length){
      const group=el(row,'div');for(const moon of satellites)checkbox(group,moon);
    }
  }
  for(const n of names){
    if(n!==sorted.at(-1))$('a').add(new Option(n,n));
    $('origin').add(new Option(n,n));
  }
  for(let i=1;i<=5;i++)$('follow').add(new Option('L'+i,i));
  $('all').onclick=()=>sources(names.slice());
  $('planets').onclick=()=>sources(['Sun',...S.planets]);
  $('only').onclick=()=>sources([s.a,s.b]);
  $('include').onclick=()=>sources([...new Set([...s.active,s.a,s.b])]);
  $('a').onchange=()=>{
    const a=$('a').value,smaller=names.filter(n=>bodies[n].gm<bodies[a].gm);
    const b=a==='Sun'?'Earth':smaller.find(n=>bodies[n].parent===a)||smaller[0];
    restore({...s,a,b,origin:a,scope:'pair',show:true});
  };
  $('b').onchange=()=>restore({...s,b:$('b').value,scope:'pair',show:true});
  $('step').onchange=()=>restore({...s,step:+$('step').value});
  $('scope').onchange=()=>restore({...s,scope:$('scope').value});
  for(const key of ['show','free'])$(key).onchange=()=>restore({...s,[key]:$(key).checked});
  for(const view of ['well','map'])$(view).onclick=()=>restore({...s,view});
  $('origin').onchange=()=>{
    const origin=$('origin').value;
    restore({...s,origin,xyz:sub(S.calc(s).p,S.positions(s.ms)[origin])});
  };
  $('follow').onchange=()=>{
    if(+$('follow').value)return track(+$('follow').value);
    const v=S.calc(s);restore({...s,follow:0,xyz:sub(v.p,v.pos[s.origin])});
  };
  $('scene').onclick=e=>{
    stop();if(raf){cancelAnimationFrame(raf);render();}
    pick(e.offsetX/$('scene').clientWidth,e.offsetY/$('scene').clientHeight);
  };
  for(const k of [...axes,'date','time'])$(k).oninput=()=>{
    stop();
    const next={...s,ms:Date.parse($('date').value+'T'+$('time').value+'Z'),xyz:s.follow?s.xyz:axes.map(k=>$(k).valueAsNumber)};
    try{S.validate(next);}catch{return error('Check the date (1900–2100), UTC time and XYZ offsets (±10¹³ km).');}
    s=next;error();schedule();
    $('back').disabled=s.ms-s.step*1000<O.min;$('next').disabled=$('play').disabled=s.ms+s.step*1000>O.max;
  };
  function step(n){
    const t=s.ms+n*s.step*1000;
    if(t<O.min||t>O.max||document.hidden||$('lab').hidden||invalid){stop();return false;}
    s.ms=t;clock();schedule();return true;
  }
  function tick(){if(step(1))timer=setTimeout(tick,210);}
  $('play').onclick=()=>{if(timer)return stop();$('play').textContent='Pause';tick();};
  $('back').onclick=()=>{stop();step(-1);};$('next').onclick=()=>{stop();step(1);};
  $('now').onclick=()=>restore({...s,ms:O.defaults().ms});
  $('mode').addEventListener('click',schedule);
  new ResizeObserver(schedule).observe($('scene'));
  new MutationObserver(()=>{if($('lab').hidden)stop();}).observe($('lab'),{attributes:true,attributeFilter:['hidden']});
  $('link').onclick=()=>{$('mode').click();$('lab').scrollIntoView();};
  $('choose').onclick=()=>$('count').closest('aside').scrollIntoView();
  $('return').onclick=()=>$('lab').scrollIntoView();
  $('expand').onclick=()=>{
    try{
      const run=OrbitView.snapshot(),v=O.measure(run);
      restore({...S.defaults(),ms:run.ms,step:run.step,origin:'Earth',follow:0,xyz:v.p});
    }catch{return;}
    $('link').click();
  };
  $('original').onclick=()=>{
    const v=S.calc(s);
    OrbitView.restore({...O.defaults(),ms:s.ms,origin:0,xyz:sub(v.p,v.pos.Earth),step:Math.min(604800,s.step)});
    byId('orb-mode').click();byId('orb-lab').scrollIntoView();
  };
  byId('rn-open').addEventListener('click',stop);
  $('log').onclick=()=>byId('rn-open').click();
  $('cite').onclick=()=>{stop();ResearchNotebook.cite('NASA JPL Horizons · https://ssd.jpl.nasa.gov/horizons/ · Satellite properties · https://ssd.jpl.nasa.gov/sats/phys_par/');};
  const file=(suffix,text,type='text/csv')=>EHTView.download('solar-'+iso(s.ms).replaceAll(':','')+'-'+suffix,text,type);
  $('json').onclick=()=>{
    stop();file('observation.json',JSON.stringify({settings:s,utc:utc(s.ms),bodies,measurement:S.calc(s),
      units:'Heliocentric J2000 ecliptic XYZ in km, GM in km³/s², g in m/s², phi in J/kg, step in s',
      methods:[...document.querySelectorAll('#sol-lab details:last-child p')].map(p=>p.textContent)},null,2),'application/json');
  };
  $('lcsv').onclick=()=>{
    stop();const {pair}=S.calc(s);
    file('points.csv',['utc,primary,secondary,point,primary_x_km,primary_y_km,primary_z_km,primary_distance_km,secondary_distance_km',
      ...pair.points.map((p,i)=>[iso(s.ms)+'Z',s.a,s.b,'L'+(i+1),...sub(p,pair.a),norm(sub(p,pair.a)),norm(sub(p,pair.b))].join(','))].join('\r\n'));
  };
  $('csv').onclick=()=>{
    stop();const lines=['utc,sources,primary,secondary,probe,sun_x_km,sun_y_km,sun_z_km,gx_m_s2,gy_m_s2,gz_m_s2,total_m_s2,phi_J_kg'];
    for(let i=-60;i<=60;i++){
      const ms=s.ms+i*s.step*1000;if(ms<O.min||ms>O.max)continue;
      const v=S.calc({...s,ms});lines.push([iso(ms)+'Z',s.active.join('|'),s.a,s.b,s.follow?'L'+s.follow:s.origin,...v.p,...v.g,norm(v.g),v.phi].join(','));
    }
    file('series.csv',lines.join('\r\n'));
  };
  restore(s);if(location.hash==='#solar-system')$('lab').scrollIntoView();
  return {snapshot:()=>{if(invalid)throw Error('Invalid input');return structuredClone(s);},restore,summary};
})();
