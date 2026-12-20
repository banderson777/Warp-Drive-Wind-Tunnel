'use strict';
const StrainView=(()=>{
  const G=Strain,$=id=>document.getElementById('strain-'+id);
  const gold='#ffcf79',dim='#b0c2dc',grid='#253953';
  const fmt=n=>n.toPrecision(3),ms=i=>G.ms(i).toFixed(2)+' ms';
  const units=s=>s.channel==='white'?' σ':' h';
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  let s=G.defaults(),frame=0;
  const snapshot=()=>structuredClone(s);
  function schedule(){
    if(!frame&&!$('lab').hidden)frame=requestAnimationFrame(render);
  }
  function restore(state){
    G.validate(state);s=structuredClone(state);
    $('A').value=s.ids[0];$('B').value=s.ids[1];
    for(const k of ['channel','length','window'])$(k).value=s[k];
    Object.assign($('probe'),{min:-.75*s.length,max:s.length/4-1,value:s.probe});
    schedule();
  }
  function timing(state){
    const c=G.compare(state);
    if(!c)return state.ids[0]===state.ids[1]?'Same recording in both panels. Select two different detectors for a lag scan.':
      'Different recordings with unrelated GPS epochs. Compare waveform structure only. Lag scan disabled.';
    const direction=c.lag===0?'Zero lag':('Panel B '+(c.lag<0?'leads':'trails')+' A by '+ms(Math.abs(c.lag)));
    return direction+' at the strongest absolute correlation (r = '+c.r.toFixed(3)+', ±29.30 ms search). This exploratory lag can reflect noise.';
  }
  function summary(state){
    const rows=state.ids.map((id,i)=>{
      const probe=G.probe(id,state);
      return (i?'B':'A')+' · '+G.label(id)+' · '+fmt(probe.value)+units(state)+' · '+probe.strongest.hz+' Hz';
    });
    return [G.ms(state.length)+' ms span · '+G.ms(state.window)+' ms Hann · probe '+ms(state.probe),...rows,timing(state)].join('\n');
  }
  function rotate(dx,dy){
    s.yaw=(s.yaw+dx)%(2*Math.PI);s.pitch=clamp(s.pitch+dy,.1,1.5);schedule();
  }
  function panel(id,index){
    const select=$(id);
    for(const key of Object.keys(G.sets))select.add(new Option(G.label(key),key));
    select.onchange=()=>{s.ids[index]=select.value;schedule();};
    const box=document.createElement('section');box.className='plot';$('plots').append(box);
    box.innerHTML='<h3></h3><canvas class="strain-line"></canvas><canvas class="strain-map" tabindex="0"></canvas>'+
      '<div class="strain-key"><span>−36 dB</span><i></i><span>0 dB</span></div><div class="sky-data"></div><a class="eht-link" target="_blank" rel="noopener noreferrer">Source HDF5 · GWOSC</a>';
    const [title,line,map,,stats,link]=box.children;
    const rows=['Probe value','Strongest bin at probe','RMS · displayed span','Peak |value|','Maximum bin amplitude','GPS at zero'].map(name=>{
      const row=document.createElement('div'),value=document.createElement('strong');
      row.append(name,value);stats.append(row);return value;
    });
    let drag,key,p;
    function pick(e){
      const r=e.currentTarget.getBoundingClientRect();
      $('probe').value=Math.round(((e.clientX-r.left)/r.width-.115)/.84*s.length-.75*s.length);
      $('probe').oninput();
    }
    line.onclick=pick;
    map.onpointerdown=e=>{
      if(!s.spatial){pick(e);return;}
      drag=[e.clientX,e.clientY];map.setPointerCapture(e.pointerId);
    };
    map.onlostpointercapture=()=>{drag=null;};
    map.onpointermove=e=>{
      if(!drag||!s.spatial)return;
      rotate((e.clientX-drag[0])*.01,(e.clientY-drag[1])*.01);drag=[e.clientX,e.clientY];
    };
    map.onkeydown=e=>{
      const changes={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.10],ArrowDown:[0,-.10]};
      if(s.spatial&&Object.hasOwn(changes,e.key)){e.preventDefault();rotate(...changes[e.key]);}
    };
    return ()=>{
      const source=s.ids[index],next=[source,s.length,s.channel,s.window].join('/');
      if(next!==key){
        p=G.analyze(source,s);key=next;
        title.textContent=id+' · '+G.label(source);link.href=p.meta.url;
        line.setAttribute('aria-label','Waveform for '+G.label(source));
      }
      const q=G.probe(p.id,s),unit=units(s);
      map.setAttribute('aria-label',(s.spatial?'3D time-frequency surface. Arrow keys rotate. ':'Spectrogram. ')+G.label(source));
      const values=[fmt(q.value)+unit,q.strongest.hz+' Hz',fmt(p.rms)+unit,fmt(p.peak)+unit+' at '+ms(p.peakSample),
        fmt(p.max)+unit,(p.meta.start+p.meta.center/4096).toFixed(6)];
      rows.forEach((el,i)=>{if(el.textContent!==values[i])el.textContent=values[i];});
      draw(line,map,p,index?'#b7a1ff':'#6ce9d7');
    };
  }
  function drawing(canvas,h){
    const w=640,ctx=canvas.getContext('2d');
    if(canvas.width!==2*w){canvas.width=2*w;canvas.height=2*h;}
    ctx.setTransform(2,0,0,2,0,0);
    ctx.fillStyle='#080f1d';ctx.fillRect(0,0,w,h);
    ctx.font='18px system-ui';
    function text(str,x,y,align='center',color=dim){
      ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(str,x,y);
    }
    function path(pts,color,width=1,fill){
      ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    return {ctx,path,text};
  }
  const stops=[[12,22,44],[42,51,112],[78,82,173],[39,158,189],[86,225,200],[255,223,120]];
  function color(z){
    const k=clamp(z,0,1)*5,i=Math.min(4,Math.floor(k));
    return 'rgb('+stops[i].map((v,j)=>Math.round(v+(k-i)*(stops[i+1][j]-v))).join(',')+')';
  }
  function draw(line,map,p,ink){
    const a=drawing(line,200),b=drawing(map,360);
    const X=u=>73.6+537.6*u,t=(s.probe-p.start)/s.length,px=X(t);
    const scale=s.channel==='white'?Math.ceil(p.peak):p.peak;
    const y=v=>96-55*v/scale;
    a.text(s.channel==='white'?'Whitened strain · σ':'Filtered strain · h',16,24,'left',ink);
    a.text('±'+fmt(scale),614,24,'right');
    for(let i=-1;i<=1;i++)a.path([[X(0),96+55*i],[X(1),96+55*i]],grid,1.5);
    for(let i=0;i<=4;i++){
      const x=X(i/4);
      a.path([[x,41],[x,151]],grid);
      a.text(G.ms(p.start+i*s.length/4).toFixed(1),x,177,i===4?'right':'center');
    }
    a.text('ms',16,177,'left');
    a.path(p.trace.map((v,i)=>[X(i/s.length),y(v)]),ink,1.65);
    a.path([[px,35],[px,154]],gold,2);
    a.ctx.beginPath();a.ctx.arc(px,y(p.trace[s.probe-p.start]),4.5,0,Math.PI*2);a.ctx.fillStyle=gold;a.ctx.fill();
    const z=p.frames.map(f=>f.bins.map(q=>clamp(1+20*Math.log10(q.amplitude/p.max)/36,0,1)));
    if(s.spatial){surface(b,z,t,p);return;}
    const n=z.length,m=z[0].length,dy=266/m,dx=537.6/n;
    b.text('Frequency · Hz',16,23,'left');
    b.text('Time · ms',611,23,'right');
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      b.ctx.fillStyle=color(z[i][j]);b.ctx.fillRect(X(i/n),36+(m-1-j)*dy,dx+.6,dy+.6);
    }
    for(let i=0;i<=4;i++){
      const j=Math.round(i*(m-1)/4);
      b.text(p.frames[0].bins[j].hz,59,42+(m-.5-j)*dy,'right');
      b.text(G.ms(p.start+i*s.length/4).toFixed(1),X(i/4),332,i===4?'right':'center');
    }
    b.path([[px,36],[px,302]],gold,2.4);
  }
  function surface(b,z,t,p){
    const cy=Math.cos(s.yaw),sy=Math.sin(s.yaw),sn=Math.sin(s.pitch),cs=Math.cos(s.pitch);
    const n=z.length,m=z[0].length;
    function at(u,v,h){
      const x=(u-.5)*2,y=(v-.5)*1.42,depth=x*sy+y*cy;
      return [320+213*(x*cy-y*sy),177+100*depth*sn-(h-.5)*130*cs,depth];
    }
    const mesh=z.map((row,i)=>row.map((h,j)=>at(i/n,j/(m-1),h)));
    const tiles=[];
    for(let i=1;i<n;i++)for(let j=1;j<m;j++){
      const corners=[mesh[i-1][j-1],mesh[i][j-1],mesh[i][j],mesh[i-1][j]];
      tiles.push({corners,d:corners[0][2]+corners[2][2],h:(z[i-1][j-1]+z[i][j-1]+z[i][j]+z[i-1][j])/4});
    }
    const base=[[0,0],[1,0],[1,1],[0,1],[0,0]].map(([u,v])=>at(u,v,0));
    b.path(base,'#416184',1.5,'#101e32');
    for(const tile of tiles.sort((a,b)=>a.d-b.d))b.path(tile.corners,'#11274599',.9,color(tile.h));
    const near=Math.min(n-1,Math.round(t*n));
    b.path(mesh[near],gold,2.7);
    b.text('Height · relative dB',14,23,'left');
    b.text('Probe frame '+ms(p.frames[near].sample),624,23,'right',gold);
    // Inset the markers so they remain distinct when both axes increase toward the same corner.
    const timeInk='#77edda',freqInk='#c6acff';
    function axis(from,to,ink){
      b.path([from,to],ink,2.6);
      const marker=to.map((v,i)=>v*.90+from[i]*.10);
      b.ctx.beginPath();b.ctx.arc(marker[0],marker[1],5,0,2*Math.PI);b.ctx.fillStyle=ink;b.ctx.fill();
    }
    const nearY=cy>=0?1:0,nearX=sy>=0?1:0;
    axis(at(0,nearY,0),at(1,nearY,0),timeInk);
    axis(at(nearX,0,0),at(nearX,1,0),freqInk);
    const bins=p.frames[0].bins;
    b.text('Time  '+G.ms(p.start)+' to '+G.ms(p.start+s.length)+' ms',14,345,'left',timeInk);
    b.text('Frequency  '+bins[0].hz+' to '+bins.at(-1).hz+' Hz',626,345,'right',freqInk);
  }
  const panels=[panel('A',0),panel('B',1)];
  function render(){
    frame=0;if($('lab').hidden)return;
    $('flat').setAttribute('aria-pressed',!s.spatial);$('space').setAttribute('aria-pressed',s.spatial);
    $('angle').hidden=!s.spatial;$('plots').classList.toggle('orbit',s.spatial);
    $('time').textContent=ms(s.probe);
    $('guide').textContent=s.spatial?'Drag either surface or use arrow keys to rotate both. Dots mark increasing axes. Gold follows the nearest spectral frame.':
      'Click a trace or spectrogram to inspect both recordings at the same relative time. Each panel uses its own amplitude scale.';
    panels.forEach(draw=>draw());
    const msg=timing(s);if($('summary').textContent!==msg)$('summary').textContent=msg;
  }
  for(const k of ['length','window','channel'])$(k).onchange=()=>{
    s[k]=k==='channel'?$(k).value:Number($(k).value);
    s.probe=clamp(s.probe,-.75*s.length,s.length/4-1);restore(s);
  };
  $('probe').oninput=()=>{s.probe=$('probe').valueAsNumber;schedule();};
  $('space').onclick=()=>{s.spatial=true;schedule();};
  $('flat').onclick=()=>{s.spatial=false;schedule();};
  $('angle').onclick=()=>{const {yaw,pitch}=G.defaults();restore({...s,yaw,pitch});};
  $('reset').onclick=()=>restore(G.defaults());
  $('swap').onclick=()=>restore({...s,ids:s.ids.slice().reverse()});
  $('ligo').onclick=()=>restore({...s,ids:G.defaults().ids});
  $('virgo').onclick=()=>restore({...s,ids:['GW170814-L1','GW170814-V1']});
  $('kagra').onclick=()=>restore({...s,ids:['GW170814-V1','O3GK-K1']});
  $('json').onclick=()=>EHTView.download('gwosc-analysis.json',JSON.stringify(G.report(s)),'application/json');
  $('csv').onclick=()=>{
    const rows=['panel,recording,channel,sample_offset,time_ms,gps_s,value,unit,source'];
    G.report(s).panels.forEach((p,i)=>p.trace.forEach((v,j)=>{
      const t=p.start+j;
      rows.push([i?'B':'A',p.id,s.channel,t,G.ms(t),(p.meta.start+p.meta.center/4096+t/G.fs).toFixed(9),v,
        s.channel==='white'?'noise_sigma':'h',p.meta.url].join(','));
    }));
    EHTView.download('gwosc-waveforms.csv',rows.join('\r\n')+'\r\n','text/csv');
  };
  $('mode').addEventListener('click',schedule);
  new ResizeObserver(schedule).observe($('plots'));
  restore(s);
  if(location.hash==='#gw-observations')$('lab').scrollIntoView();
  return {snapshot,restore,summary};
})();
