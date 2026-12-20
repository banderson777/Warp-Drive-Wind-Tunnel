'use strict';
const MatchedView=(()=>{
  const M=Matched,$=id=>document.getElementById('mf-'+id),H=M.half;
  const gold='#ffd17d',mint='#70ecdb',lilac='#c3acff',dim='#b7c7dc';
  const ms=i=>Strain.ms(i).toFixed(2)+' ms',fmt=x=>x.toFixed(2);
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const inputs={reference:'Reference',noise:'Off-source noise',inject:'Noise + injection'};
  const setting=(f,i)=>M.value(f,i)+' '+M.unit(f);
  let s=M.defaults(),frame=0;
  const snapshot=()=>structuredClone(s);
  function schedule(){
    if(!frame&&!$('lab').hidden)frame=requestAnimationFrame(render);
  }
  function restore(state){
    M.validate(state);s=structuredClone(state);
    $('probe').value=s.probe;
    plots.forEach((plot,i)=>plot.sync(s.panels[i]));schedule();
  }
  function rotate(dx,dy){
    s.yaw=(s.yaw+dx)%(2*Math.PI);s.pitch=clamp(s.pitch+dy,.12,1.5);schedule();
  }
  const summaries=new WeakMap();
  function summary(state){
    if(!summaries.has(state))summaries.set(state,state.panels.map((p,i)=>{
      const r=M.solve(p);
      const source=p.input==='inject'?M.label(p.signal,p.shape)+' injected at '+ms(p.at)+' · target '+p.strength:inputs[p.input];
      return (i?'B':'A')+' · '+p.id+' · '+source+'\n'+M.label(p.family,p.index)+' · peak SNR '+fmt(r.peak.rho)+' at '+ms(r.peak.sample)+
        (r.baseline?' · noise peak '+fmt(r.baseline.peak.rho)+' · overlap '+r.recovery.overlap.toFixed(3):'');
    }).join('\n'));
    return summaries.get(state);
  }
  function add(parent,tag,text){
    const el=document.createElement(tag);parent.append(el);if(text)el.textContent=text;return el;
  }
  function controls(id,i){
    const box=add($('controls'),'fieldset'),els={},out={},labels={};
    add(box,'legend','Panel '+id);
    function control(k,label,options,min,max){
      const row=add(box,'div'),l=add(row,'label'),el=add(row,options?'select':'input');
      labels[k]=add(l,'span',label);l.htmlFor=el.id='mf-'+id+'-'+k;els[k]=el;
      if(options){
        for(const [v,name] of Object.entries(options))el.add(new Option(name,v));
      }else{
        Object.assign(el,{type:'range',min,max,step:1});out[k]=add(l,'output');
      }
      el.oninput=()=>{
        const p=s.panels[i];p[k]=options?el.value:el.valueAsNumber;
        if(k==='input'&&p.input==='inject'){p.family=p.signal;p.index=p.shape;}
        sync(p);schedule();
      };
    }
    control('id','Recording',Object.fromEntries(Object.keys(Strain.sets).map(key=>[key,Strain.label(key)])));
    control('input','Data',inputs);
    control('signal','Inject',M.names);
    control('shape','',null,0,8);
    control('strength','Target SNR',null,0,30);
    control('at','Inject at',null,-128,128);
    control('family','Search with',M.names);
    control('index','',null,0,8);
    const match=add(box,'button','Match search to injection');
    match.onclick=()=>{
      const p=s.panels[i];p.family=p.signal;p.index=p.shape;sync(p);schedule();
    };
    function sync(p){
      for(const [k,el] of Object.entries(els))el.value=p[k];
      for(const k of ['signal','shape','strength','at'])els[k].parentElement.hidden=p.input!=='inject';
      match.hidden=p.input!=='inject';
      for(const [k,f] of [['shape',p.signal],['index',p.family]]){
        labels[k].textContent=f==='nr'?'Total mass':'Scale frequency';
        out[k].textContent=setting(f,p[k]);
      }
      out.strength.textContent=p.strength;out.at.textContent=ms(p.at);
    }
    return sync;
  }
  function plot(id,i){
    const sync=controls(id,i),card=add($('plots'),'section');card.className='plot';
    const title=add(card,'h3'),sub=add(card,'p'),line=add(card,'canvas'),map=add(card,'canvas');
    line.className='mf-line';map.className='mf-map';map.tabIndex=0;
    const legend=add(card,'div');legend.className='strain-key';
    add(legend,'span','0');add(legend,'i');const max=add(legend,'span');
    const stats=add(card,'div');stats.className='sky-data';
    const rows=['Selected peak','Probe SNR','Best in bank','Noise-only peak','At injection','Peak offset','Noiseless overlap','GPS at zero'].map(name=>{
      const row=add(stats,'div');row.append(name);return add(row,'strong');
    });
    let drag,key,r;
    function pick(e){
      const rect=e.currentTarget.getBoundingClientRect();
      const x=(e.clientX-rect.left)*640/rect.width,y=(e.clientY-rect.top)*320/rect.height;
      s.probe=clamp(Math.round((x-76)/540*2*H)-H,-H,H);$('probe').value=s.probe;
      if(e.currentTarget===map&&y>=40&&y<282){
        const p=s.panels[i];p.index=8-Math.floor((y-40)/242*9);sync(p);
      }
      schedule();
    }
    line.onclick=pick;
    map.onpointerdown=e=>{
      if(!s.spatial){pick(e);return;}
      map.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
    };
    map.onlostpointercapture=()=>{drag=null;};
    map.onpointermove=e=>{
      if(!drag||!s.spatial)return;
      rotate((e.clientX-drag[0])*.01,(e.clientY-drag[1])*.01);drag=[e.clientX,e.clientY];
    };
    map.onkeydown=e=>{
      const keys={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]};
      if(s.spatial&&Object.hasOwn(keys,e.key)){e.preventDefault();rotate(...keys[e.key]);}
    };
    function draw(){
      const p=s.panels[i],next=JSON.stringify(p);
      if(key!==next){
        r=M.solve(p);key=next;
        title.textContent=id+' · '+Strain.label(p.id);
        sub.textContent=p.input==='inject'?'Injected '+M.label(p.signal,p.shape)+' · target '+p.strength:
          p.input==='noise'?'Off-source noise · no injection':p.id==='O3GK-K1'?'KAGRA background · no injection':'Event data · no injection';
        line.setAttribute('aria-label','Whitened data, fit and filter SNR for '+p.id);
        max.textContent=fmt(r.best.rho)+' SNR';
      }
      map.setAttribute('aria-label',M.names[p.family]+' bank. '+(s.spatial?'Arrow keys rotate both surfaces.':'Click a row to select a filter.'));
      const a=r.recovery;
      const values=[fmt(r.peak.rho)+' at '+ms(r.peak.sample),fmt(r.bank[p.index].scores[s.probe+H]),
        fmt(r.best.rho)+' · '+setting(p.family,r.best.index),r.baseline&&fmt(r.baseline.peak.rho),
        a&&fmt(a.rhoAt)+' vs '+fmt(a.noiseAt)+' noise',a&&a.errorSamples!==null?ms(a.errorSamples):null,
        a&&a.overlap.toFixed(3),r.origin.toFixed(6)];
      rows.forEach((el,j)=>{el.parentElement.hidden=values[j]===null;if(el.textContent!==values[j])el.textContent=values[j];});
      traces(canvas(line),p,r,i?lilac:mint);
      if(s.spatial)surface(canvas(map),p,r);else heat(canvas(map),p,r);
      return r;
    }
    return {sync,draw};
  }
  function canvas(el){
    if(el.width!==1280){el.width=1280;el.height=640;}
    const ctx=el.getContext('2d');ctx.setTransform(2,0,0,2,0,0);
    ctx.fillStyle='#080f1d';ctx.fillRect(0,0,640,320);ctx.lineJoin='round';ctx.font='18px system-ui';
    function text(str,x,y,align='center',color=dim){
      ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(str,x,y);
    }
    function path(points,color,width=1,fill){
      ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    return {ctx,text,path};
  }
  const X=t=>76+540*(t+H)/(2*H);
  function ticks(b){
    for(let t=-H;t<=H;t+=H/2)b.text(Number(Strain.ms(t).toFixed(1)),X(t),307,t===H?'right':'center');
    b.text('ms',12,307,'left');
  }
  function markers(b,p,top,bottom){
    if(p.input==='inject'&&p.strength>0){
      b.ctx.setLineDash([6,5]);b.path([[X(p.at),top],[X(p.at),bottom]],gold,2.5);b.ctx.setLineDash([]);
    }
    b.path([[X(s.probe),top],[X(s.probe),bottom]],'#ffffffa6',1.6);
  }
  function traces(b,p,r,ink){
    const scale=Math.ceil(Math.max(...r.trace.map(Math.abs),...r.fit.map(Math.abs)));
    const peak=Math.ceil(Math.max(r.peak.rho,r.baseline?.peak.rho||0));
    b.text('Data',16,23,'left',ink);b.text('Fit',74,23,'left',gold);
    b.text(M.label(p.family,p.index),615,23,'right');
    for(let i=0;i<=4;i++){
      const x=X(i*H/2-H);b.path([[x,39],[x,146]],'#243551');b.path([[x,194],[x,281]],'#243551');
    }
    for(const y of [39,92,146,194,281])b.path([[76,y],[616,y]],'#263954',1.4);
    b.text('+'+scale+'σ',66,50,'right');b.text('−'+scale+'σ',66,145,'right');
    const curve=(a,y,k,c,w)=>b.path(a.map((v,i)=>[X(i-H),y-k*v]),c,w);
    curve(r.trace,92,53/scale,ink,1.45);curve(r.fit,92,53/scale,gold,2.5);
    b.text('Filter SNR',16,178,'left',ink);
    if(r.baseline){
      b.text('Noise only',612,178,'right');curve(r.baseline.scores,281,87/peak,'#9aa6bd',1.6);
    }
    curve(r.bank[p.index].scores,281,87/peak,ink,2.5);
    b.text(peak,66,206,'right');b.text('0',66,281,'right');
    markers(b,p,39,281);ticks(b);
  }
  const stops=[[12,22,44],[42,51,112],[78,82,173],[39,158,189],[86,225,200],[255,223,120]];
  const palette=Array.from({length:256},(_,k)=>{
    const u=k/51,j=Math.min(4,Math.floor(u));
    return 'rgb('+stops[j].map((v,i)=>Math.round(v+(stops[j+1][i]-v)*(u-j))).join(',')+')';
  });
  const color=x=>palette[Math.round(255*clamp(x,0,1))];
  function heat(b,p,r){
    const h=242/9;
    b.text('Bank · '+M.unit(p.family),14,24,'left');b.text('Selected '+setting(p.family,p.index),616,24,'right',gold);
    for(const row of r.bank){
      const y=40+h*(8-row.index);
      b.text(row.parameter,64,y+20,'right',row.index===p.index?gold:dim);
      row.scores.forEach((v,j)=>{
        b.ctx.fillStyle=color(v/r.best.rho);
        b.ctx.fillRect(X(j-H)-.7,y,1.9,h+.2);
      });
    }
    b.ctx.strokeStyle=gold;b.ctx.lineWidth=2;b.ctx.strokeRect(76,40+h*(8-p.index),540,h);
    markers(b,p,40,282);ticks(b);
  }
  function surface(b,p,r){
    const c=Math.cos(s.yaw),d=Math.sin(s.yaw),sn=Math.sin(s.pitch),cs=Math.cos(s.pitch);
    const at=(t,j,z)=>{
      const x=t/H,y=(j-4)*.175,depth=x*d+y*c;
      return [320+226*(x*c-y*d),160+90*sn*depth-(z-.5)*142*cs,depth];
    };
    // Preserve narrow chirp maxima even at the reduced 3D mesh resolution.
    const rows=r.bank.map(row=>row.scores.map((v,i)=>at(i-H,row.index,v/r.best.rho)));
    const cells=[];
    for(let j=1;j<9;j++)for(let k=1;k<=2*H;k++){
      const pts=[rows[j-1][k-1],rows[j-1][k],rows[j][k],rows[j][k-1]];
      const z=(r.bank[j-1].scores[k]+r.bank[j].scores[k]+r.bank[j-1].scores[k-1]+r.bank[j].scores[k-1])/(4*r.best.rho);
      cells.push({pts,depth:pts[0][2]+pts[2][2],z});
    }
    for(const cell of cells.sort((a,b)=>a.depth-b.depth)){
      const ink=color(cell.z);b.path(cell.pts,ink,.85,ink);
    }
    rows.forEach(row=>b.path(row,'#99cef18a',1));
    b.path(rows[p.index],gold,2.5);
    b.path(rows.map(row=>row[s.probe+H]),'#ffffffbc',1.8);
    b.text('Height · SNR',14,22,'left');b.text('Selected '+setting(p.family,p.index),620,22,'right',gold);
    function axis(a,z,ink){
      b.path([a,z],ink,2.4);b.ctx.beginPath();b.ctx.arc(.1*a[0]+.9*z[0],.1*a[1]+.9*z[1],4,0,2*Math.PI);b.ctx.fillStyle=ink;b.ctx.fill();
    }
    const j=c>=0?8:0,t=d>=0?H:-H;
    axis(at(-H,j,0),at(H,j,0),mint);axis(at(t,0,0),at(t,8,0),lilac);
    b.text('Time · ±187.5 ms',14,307,'left',mint);
    b.text('Bank · '+M.value(p.family,0)+' to '+setting(p.family,8),618,307,'right',lilac);
  }
  const plots=[plot('A',0),plot('B',1)];
  function render(){
    frame=0;if($('lab').hidden)return;
    $('flat').setAttribute('aria-pressed',!s.spatial);$('space').setAttribute('aria-pressed',s.spatial);
    $('angle').hidden=!s.spatial;$('plots').classList.toggle('orbit',s.spatial);
    $('time').textContent=ms(s.probe);
    $('guide').textContent=s.spatial?'Drag either bank or use arrow keys to rotate both. Gold highlights the selected filter. Dots mark increasing axes.':
      'Click a bank row to select a filter. Click a waveform to probe both panels. Gold outlines the selected row.';
    const [a,b]=plots.map(plot=>plot.draw());
    const [x,y]=s.panels;
    const same=x.id===y.id&&a.origin===b.origin;
    const identical=same&&x.input==='inject'&&y.input==='inject'&&['signal','shape','strength','at'].every(k=>x[k]===y[k]);
    let msg='Different excerpts. Each search uses the noise spectrum for its own recording. Peak times are relative to the GPS times shown.';
    if(same)msg='Same underlying recording. Compare the selected filters and their noise-only responses.';
    if(identical)msg='Same injected data. At the injection time, the filters retain '+(100*a.recovery.overlap).toFixed(1)+'% and '+
      (100*b.recovery.overlap).toFixed(1)+'% of the ideal signal SNR before noise.';
    if(same&&[x.input,y.input].includes('noise')&&[x.input,y.input].includes('inject')&&x.family===y.family&&x.index===y.index){
      const rec=a.recovery||b.recovery;
      msg='Same noise and filter. At '+ms(rec.at)+' the SNR changes from '+fmt(rec.noiseAt)+' to '+fmt(rec.rhoAt)+' with the injection.';
    }
    if(msg!==$('summary').textContent)$('summary').textContent=msg;
  }
  $('probe').oninput=()=>{s.probe=$('probe').valueAsNumber;schedule();};
  $('space').onclick=()=>{s.spatial=true;schedule();};
  $('flat').onclick=()=>{s.spatial=false;schedule();};
  $('angle').onclick=()=>{const {yaw,pitch}=M.defaults();restore({...s,yaw,pitch});};
  $('reset').onclick=()=>restore(M.defaults());
  $('event').onclick=()=>restore({...s,panels:M.defaults().panels,probe:0});
  $('copy').onclick=()=>restore({...s,panels:[s.panels[0],{...s.panels[0]}]});
  function demo(mismatch){
    const p={...M.defaults().panels[0],family:'fall',index:3,input:'inject',at:50};
    restore({...s,probe:0,panels:mismatch?[p,{...p,family:'nr',index:5}]:[{...p,input:'noise'},p]});
  }
  $('control').onclick=()=>demo(false);$('mismatch').onclick=()=>demo(true);
  document.getElementById('strain-filter').onclick=()=>{
    const state=M.defaults(),pair=StrainView.snapshot();
    state.panels.forEach((p,i)=>p.id=pair.ids[i]);state.spatial=pair.spatial;
    restore(state);$('mode').click();$('lab').scrollIntoView();
  };
  $('json').onclick=()=>EHTView.download('matched-filter.json',JSON.stringify(M.report(s)),'application/json');
  $('csv').onclick=()=>{
    const rows=['panel,source,mode,filter,parameter,unit,signal,signal_parameter,target_snr,injection_sample,offset_ms,gps_s,whitened_data,fit,injection,snr,noise_only_snr'];
    M.report(s).results.forEach((r,i)=>{
      const p=s.panels[i];
      r.trace.forEach((v,j)=>rows.push([i?'B':'A',p.id,p.input,p.family,M.value(p.family,p.index),M.unit(p.family),
        ...(r.injected?[p.signal,M.value(p.signal,p.shape),p.strength,p.at]:['','','','']),
        Strain.ms(j-H),(r.origin+(j-H)/M.fs).toFixed(9),v,r.fit[j],r.injected?.[j],r.bank[p.index].scores[j],r.baseline?.scores[j]].join(',')));
    });
    EHTView.download('matched-filter.csv',rows.join('\r\n')+'\r\n','text/csv');
  };
  $('mode').addEventListener('click',schedule);
  new ResizeObserver(schedule).observe($('plots'));
  restore(s);
  if(location.hash==='#matched-filter')$('lab').scrollIntoView();
  return {snapshot,restore,summary};
})();
