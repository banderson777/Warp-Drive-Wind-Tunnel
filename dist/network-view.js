'use strict';
const NetworkView=(()=>{
  const N=GWNetwork,M=Matched,$=k=>document.getElementById('net-'+k);
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),rad=Math.PI/180;
  const mint='#71eed8',gold='#ffd07f',dim='#b7cae4',pink='#ff90d2',white='#ffffff';
  const pos=q=>q.ra+'° / '+q.dec+'°',fmt=x=>x.toFixed(2),pct=x=>(100*x).toFixed(2)+'%';
  const add=(parent,tag,text,cls)=>{
    const el=document.createElement(tag);parent.append(el);
    if(text)el.textContent=text;if(cls)el.className=cls;return el;
  };
  const B=Bayes;
  let s={...N.defaults(),bayes:B.defaults()},pending=0,busy=false,job=0;
  let calToken=0,calBusy=false,calRows=null;
  function schedule(){if(!pending&&!$('lab').hidden)pending=requestAnimationFrame(render);}
  function snapshot(){return structuredClone({...s,run:s.run||busy});}
  function record(){
    return plots.map((plot,i)=>{
      const {result:r,bg,post}=plot.compute();
      const counts=results?.[i].counts;
      const run=counts?' · recovered / localized by target SNR\n'+counts.slice(1).map(q=>q.target+' → '+q.recovered+' / '+q.localized).join('  '):'';
      const tail=calRows?estimate(i):null;
      return (i?'B':'A')+' · peak '+fmt(r.peak.rho)+' at '+pos(r.peak)+' · slides ≥ peak '+bg.exceed+'/32'+
        (post?'\nMAP '+pos(post.map)+' · 50% / 90% areas '+fmt(post.r50.area)+' / '+fmt(post.r90.area)+' deg²':'')+
        (tail?'\nLong background ≥ peak '+tail.exceed+'/'+tail.n+' · tail '+pct(tail.rank):'')+run;
    }).join('\n')+(busy?'\nTests in progress when saved. Replay runs all trials.':'');
  }
  function summary(run){
    return run.panels.map((p,i)=>(i?'B':'A')+' · '+N.networks[p.network]+' · '+N.inputs[p.input]+' · '+
      M.label(p.family,p.index)+' · '+N.models[p.model]+(p.input==='inject'?' · SNR '+p.strength+' at '+pos(run):'')+
      (run.bayes?.layers[i]==='posterior'?' · Bayesian σ '+run.bayes.sigma[i]:' · SNR')+
      (p.input!=='reference'&&run.bayes?.windows[i]?' · window '+run.bayes.windows[i]:'' )).join('\n')+
      (run.bayes?.calibrate?'\nReplay includes long background calibration.':'')+
      (run.run?'\nReplay includes '+run.trials+' trials per strength · minimum SNR '+run.threshold:'');
  }
  function controls(id,i){
    const box=add($('controls'),'fieldset'),inputs={};
    add(box,'legend','Panel '+id);
    for(const [key,label,choices] of [['network','Network',N.networks],['input','Data',N.inputs],
      ['family','Template',M.names],['index','Scale'],['model','Polarization',N.models],['strength','Target SNR']]){
      const row=add(box,'div'),l=add(row,'label'),name=add(l,'span',label);
      const el=add(row,choices?'select':'input');l.htmlFor=el.id='net-'+id+'-'+key;
      let output;
      if(choices)for(const [k,v] of Object.entries(choices))el.add(new Option(v,k));
      else{
        Object.assign(el,{type:'range',min:0,max:key==='index'?8:30,step:1});output=add(l,'output');
      }
      inputs[key]={row,el,output,name};
      const update=()=>{
        const p=s.panels[i];p[key]=choices?el.value:el.valueAsNumber;
        if(key==='family')p.model=p.family==='nr'?'circular':'plus';
        if(key!=='strength'&&key!=='input'){clearTests();clearCalibration();}
        else clearCalibration();
        sync();schedule();
      };
      el.onchange=update;
      if(!choices)el.oninput=()=>{output.textContent=key==='index'?M.value(s.panels[i].family,el.valueAsNumber)+' '+M.unit(s.panels[i].family):el.value;};
    }
    function extra(k,title,choices){
      const row=add(box,'div'),label=add(row,'label',title),el=add(row,'select');
      label.htmlFor=el.id='net-'+id+'-'+k;
      for(const [v,name] of choices)el.add(new Option(name,v));
      el.onchange=()=>{
        s.bayes[k][i]=k==='layers'?el.value:Number(el.value);
        if(k==='windows')clearCalibration();
        sync();schedule();
      };
      return el;
    }
    const mode=extra('layers','Sky statistic',[['posterior','Bayesian posterior'],['score','Coherent SNR']]);
    const sigma=extra('sigma','Amplitude prior σ',[3,8,20].map(v=>[v,v+' SNR per quadrature']));
    const window=extra('windows','Noise window',[[0,'Original · 8 s before']]);
    function sync(){
      const p=s.panels[i];for(const [k,v] of Object.entries(inputs))v.el.value=p[k];
      inputs.index.name.textContent=p.family==='nr'?'Total mass':'Scale frequency';
      inputs.index.output.textContent=M.value(p.family,p.index)+' '+M.unit(p.family);
      inputs.strength.output.textContent=p.strength;inputs.strength.row.hidden=p.input!=='inject';
      mode.value=s.bayes.layers[i];sigma.value=s.bayes.sigma[i];sigma.parentElement.hidden=mode.value==='score';
      const event=p.network==='first'?'GW150914':'GW170814';
      if(window.dataset.event!==event){
        window.dataset.event=event;window.length=1;
        B.archive(event,'H1').gps.forEach((t,n)=>window.add(new Option((n+1)+' · GPS '+t,n+1)));
      }
      window.value=s.bayes.windows[i];window.parentElement.hidden=p.input==='reference';
      $('source').hidden=!s.panels.some(q=>q.input==='inject');
    }
    return sync;
  }
  const stops=[[10,18,38],[36,42,94],[69,71,156],[32,141,182],[81,221,201],[255,215,118]];
  const palette=Array.from({length:256},(_,i)=>{
    const t=i/51,k=Math.min(4,Math.floor(t));
    return stops[k].map((x,j)=>Math.round(x+(stops[k+1][j]-x)*(t-k)));
  });
  function canvas(parent,height,cls){
    const el=add(parent,'canvas','',cls);el.width=1280;el.height=height*2;
    const ctx=el.getContext('2d');ctx.scale(2,2);
    const reset=()=>{ctx.fillStyle='#080f1d';ctx.fillRect(0,0,640,height);ctx.font='18px system-ui';};
    const text=(str,x,y,align='left',ink=dim)=>{
      ctx.fillStyle=ink;ctx.textAlign=align;ctx.fillText(str,x,y);
    };
    function line(points,color,width=1){
      ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    return {el,ctx,text,line,reset};
  }
  const cx=320,cy=195,radius=171;
  function project(ra,dec){
    if(!s.spatial)return [52+564*(1-ra/360),36+306*(90-dec)/180];
    const a=(s.yaw-ra)*rad,d=dec*rad,b=s.pitch*rad;
    const u=Math.cos(d)*Math.cos(a),v=Math.sin(d);
    if(u*Math.cos(b)+v*Math.sin(b)<0)return null;
    const x=radius*s.bayes.zoom*Math.cos(d)*Math.sin(a),y=radius*s.bayes.zoom*(v*Math.cos(b)-u*Math.sin(b));
    return x*x+y*y>radius*radius?null:[cx+x,cy-y];
  }
  function inverse(x,y){
    if(!s.spatial)return x>=52&&x<=616&&y>=36&&y<=342?[360*(616-x)/564,90-180*(y-36)/306]:null;
    const u=(x-cx)/radius/s.bayes.zoom,v=(cy-y)/radius/s.bayes.zoom,z2=1-u*u-v*v;
    if(z2<0||u*u+v*v>1/s.bayes.zoom**2)return null;
    const z=Math.sqrt(z2),b=s.pitch*rad;
    return [(s.yaw-Math.atan2(u,z*Math.cos(b)-v*Math.sin(b))/rad+720)%360,
      Math.asin(clamp(v*Math.cos(b)+z*Math.sin(b),-1,1))/rad];
  }
  // Interpolation is only for the display. Probes and peaks use actual search cells.
  function shade(layer,r,post){
    const ctx=layer.getContext('2d'),img=ctx.createImageData(640,390),a=img.data;
    const scores=r.scores,bands=post?new Uint8Array(640*390):null;
    for(let y=0;y<390;y++)for(let x=0;x<640;x++){
      const q=inverse(x+.5,y+.5);if(!q)continue;
      if(post){
        const d=post.density[B.cell(...q)],k=y*640+x;
        const c=palette[clamp(Math.round(255*(1+Math.log(Math.max(1e-20,d/post.map.density))/14)),0,255)];
        a[4*k]=c[0];a[4*k+1]=c[1];a[4*k+2]=c[2];a[4*k+3]=255;
        bands[k]=d>=post.r50.cutoff?3:d>=post.r90.cutoff?2:1;
        continue;
      }
      const ra=q[0]/5,dec=(q[1]+90)/5,i=Math.floor(ra),j=Math.floor(dec);
      const u=ra-i,v=dec-j;
      const val=(row,col)=>row===0?scores[0]:row>=36?scores.at(-1):scores[1+(row-1)*72+col%72];
      const sum=(1-v)*((1-u)*val(j,i)+u*val(j,i+1))+v*((1-u)*val(j+1,i)+u*val(j+1,i+1));
      const c=palette[clamp(Math.round(255*sum/r.peak.rho),0,255)],k=4*(y*640+x);
      a[k]=c[0];a[k+1]=c[1];a[k+2]=c[2];a[k+3]=255;
    }
    if(post)for(let k=641;k<bands.length-641;k++){
      const v=bands[k];if(v<2)continue;
      if([k-1,k+1,k-640,k+640].some(j=>bands[j]&&bands[j]<v))
        a.set(v===3?[255,255,255,255]:[115,254,230,255],4*k);
    }
    ctx.putImageData(img,0,0);
  }
  function drawMap(b,layer,p,r,refresh,post){
    b.reset();if(refresh)shade(layer,r,post);
    const {ctx,text,line}=b;ctx.drawImage(layer,0,0);
    function grid(make,n){
      let path=[];
      for(let i=0;i<=n;i++){
        const a=make(i);
        if(a)path.push(a);else if(path.length){line(path,'#b4dcff42');path=[];}
      }
      line(path,'#b4dcff42');
    }
    for(let a=0;a<=360;a+=30)grid(i=>project(a,i-90),180);
    for(let d=-90;d<=90;d+=30)grid(i=>project(i,d),360);
    if(!s.spatial){
      for(let a=0;a<=360;a+=60)text(a+'°',project(a,0)[0],370,'center');
      for(let d=-90;d<=90;d+=30)text(d+'°',46,project(0,d)[1]+6,'right');
      text('Dec',10,21);text('Right ascension',616,21,'right');
    }else{
      text('Center · RA / Dec',14,25);text(Math.round((s.yaw+360)%360)+'° / '+Math.round(s.pitch)+'°',14,49);
      text('North up',619,25,'right');
    }
    function mark(q,ink,shape){
      const point=project(q.ra,q.dec);if(!point)return false;
      const [x,y]=point;
      for(const [color,w] of [['#060b17',5],[ink,2.6]]){
        if(shape==='cross'){
          line([[x-10,y],[x+10,y]],color,w);line([[x,y-10],[x,y+10]],color,w);
        }else{
          ctx.beginPath();ctx.arc(x,y,shape==='ring'?12:7,0,2*Math.PI);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
        }
      }
      return true;
    }
    const visible=mark(post?.map??r.peak,gold,'peak');
    if(p.input==='inject'&&p.strength)mark(s,pink,'ring');
    if(s.probe!==null)mark(post&&s.bayes.probe!==null?B.grid[s.bayes.probe]:N.grid[s.probe],white,'cross');
    if(!visible)text('Peak outside view',14,365,'left',gold);
  }
  function navigation(el){
    let drag=null;
    function rotate(dx,dy){
      s.yaw=(s.yaw+dx+360)%360;s.pitch=clamp(s.pitch+dy,-90,90);schedule();
    }
    function pick(e){
      const r=el.getBoundingClientRect(),q=inverse((e.clientX-r.left)*640/r.width,(e.clientY-r.top)*390/r.height);
      if(q){s.probe=N.cell(...q);s.bayes.probe=B.cell(...q);schedule();}
    }
    el.onpointerdown=e=>{
      if(!s.spatial){pick(e);return;}
      drag={x:e.clientX,y:e.clientY,moved:false};el.setPointerCapture(e.pointerId);
    };
    el.onpointermove=e=>{
      if(!s.spatial||!drag)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<3)return;
      rotate(dx*.45/s.bayes.zoom,dy*.45/s.bayes.zoom);drag={x:e.clientX,y:e.clientY,moved:true};
    };
    el.onpointerup=e=>{if(drag&&!drag.moved)pick(e);drag=null;};
    el.onlostpointercapture=()=>{drag=null;};
    el.onkeydown=e=>{
      const keys={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,5],ArrowDown:[0,-5]};
      if(!Object.hasOwn(keys,e.key))return;
      e.preventDefault();const [dx,dy]=keys[e.key];
      if(s.spatial)rotate(dx,dy);
      else{
        const q=N.grid[s.probe??N.cell(180,0)];s.probe=N.cell(q.ra-dx,clamp(q.dec+dy,-90,90));s.bayes.probe=null;schedule();
      }
    };
  }
  function bars(b,r,bg){
    b.reset();
    const rows=bg.trials??bg.slides;
    b.text(rows.length+(bg.trials?' noise windows':' noise slides'),18,25);b.text('Peak '+fmt(r.peak.rho),620,25,'right',gold);
    const top=Math.ceil(Math.max(r.peak.rho,...rows.map(t=>t.peak.rho)));
    const y=x=>114-76*x/top;
    b.text('0',41,117,'right');b.text(top,41,48,'right');
    rows.forEach(({peak},i)=>{
      b.ctx.fillStyle=peak.rho>=r.peak.rho?pink:'#699ece';
      b.ctx.fillRect(53+i*566/rows.length,y(peak.rho),465/rows.length,114-y(peak.rho));
    });
    b.line([[50,y(r.peak.rho)],[620,y(r.peak.rho)]],gold,2.5);
  }
  function makePanel(id,i){
    const sync=controls(id,i),box=add($('plots'),'section','','plot');
    const heading=add(box,'h3'),caption=add(box,'p'),b=canvas(box,390,'net-map');
    const layer=document.createElement('canvas');layer.width=640;layer.height=390;
    b.el.tabIndex=0;navigation(b.el);
    const key=add(box,'div','','strain-key');add(key,'span','0');add(key,'i');const high=add(key,'span');
    const stats=add(box,'div','','sky-data');
    const values=['MAP · RA / Dec','50% credible area','90% credible area','Probe mass','MAP error','Injection in 90%','Peak SNR','Peak RA / Dec','Geocenter offset','Residual SNR','Probe RA / Dec','Probe SNR','Expected SNR','SNR sky error'].map(name=>{
      const row=add(stats,'div');row.append(name);return add(row,'strong');
    });
    const table=add(box,'table');
    table.innerHTML='<thead><tr><th>Site</th><th>Delay · ms</th><th>|SNR|</th><th>F+</th><th>F×</th></tr></thead>';
    const body=add(table,'tbody');
    const hist=canvas(box,130,'net-hist'),rank=add(box,'p','','net-tail');
    const resolution=add(stats,'small','','net-resolution');
    let ctx,active,slides,result,bg,post,base='',source='',camera='',prior='';
    function compute(){
      const p=s.panels[i],next=[p.network,p.family,p.index,p.model].join('/');
      if(base!==next){
        ctx=N.prepare({...p});slides=N.slidesFor(ctx);base=next;source='';
      }
      const win=p.input==='reference'?0:s.bayes.windows[i];
      const current=[p.input,p.strength,win,p.input==='inject'?s.ra+'-'+s.dec:''].join('/');
      if(source!==current){
        ctx.p={...p};active=win?B.windowAt(ctx,win-1):ctx;
        result=N.solve(active,s);bg=N.background(slides,result);
        source=current;camera='';prior='';
      }
      const nextPrior=s.bayes.layers[i]+'-'+s.bayes.sigma[i];
      if(prior!==nextPrior){
        post=s.bayes.layers[i]==='posterior'?B.posterior(active,s,s.bayes.sigma[i]):null;
        prior=nextPrior;camera='';
      }
      return {ctx,result,bg,post};
    }
    function draw(){
      const p=s.panels[i],{result:r,bg,post}=compute();
      const view=[s.spatial,s.yaw,s.pitch,s.bayes.zoom].join('/');
      if(view!==camera){
        heading.textContent=id+' · '+N.networks[p.network];
        caption.textContent=N.inputs[p.input]+' · '+M.label(p.family,p.index)+(post?' · Bayesian':' · SNR');
        key.firstChild.textContent=post?'−14':'0';high.textContent=post?'0 · log density ratio':fmt(r.peak.rho)+' SNR';
        b.el.setAttribute('aria-label',heading.textContent+' · peak '+pos(post?.map??r.peak)+'. Arrow keys move the probe or rotate the sphere.');
        resolution.hidden=!post;
        if(post)resolution.textContent=post.r50.cells+' cells in 50% region · '+post.r90.cells+' in 90%'+(post.r50.cells<10?' · resolution limited':'');
        body.replaceChildren();
        for(const d of r.detectors){
          const row=add(body,'tr');
          for(const v of [d.id,fmt(d.delayMs),fmt(d.rho),fmt(d.plus),fmt(d.cross)])add(row,'td',v);
        }
        bars(hist,r,bg);
        rank.textContent=bg.exceed+' / 32 at or above peak · adjusted tail '+pct(bg.rank);
        hist.el.setAttribute('aria-label',rank.textContent);
      }
      drawMap(b,layer,p,r,view!==camera,post);camera=view;
      const probe=post&&s.bayes.probe!==null?B.grid[s.bayes.probe]:N.grid[s.probe];
      const cells=[post&&pos(post.map),post&&fmt(post.r50.area)+' deg²',post&&fmt(post.r90.area)+' deg²',
        post&&probe?pct(post.mass[B.cell(probe.ra,probe.dec)]):null,post?.truth?fmt(post.truth.error)+'°':null,
        post?.truth?(post.truth.in90?'Yes':'No'):null,
        fmt(r.peak.rho),pos(r.peak),fmt(Strain.ms(r.peak.sample))+' ms',fmt(r.residual),
        s.probe===null?null:pos(probe),s.probe===null||post?null:fmt(r.scores[s.probe]),
        r.expected===null?null:fmt(r.expected),r.error===null?null:fmt(r.error)+'°'];
      values.forEach((el,k)=>{el.parentElement.hidden=cells[k]===null;el.textContent=cells[k];});
    }
    return {sync,compute,draw};
  }
  const plots=[makePanel('A',0),makePanel('B',1)];
  function estimate(i){
    const p=s.panels[i];
    return B.estimate(calRows[i],plots[i].compute().result.peak.rho,p.input==='reference'?0:s.bayes.windows[i]);
  }
  function clearCalibration(){
    calToken++;calBusy=false;calRows=null;s.bayes.calibrate=false;
    $('calplots').replaceChildren();$('calplots').hidden=true;$('bgcsv').disabled=true;
    $('calmsg').textContent='';$('cal').textContent='Run background search';$('json').disabled=busy;
  }
  function calibration(){
    clearCalibration();s.bayes.calibrate=true;calBusy=true;$('json').disabled=true;
    $('cal').textContent='Cancel background search';
    const token=calToken,batches=plots.map(plot=>B.calibration(plot.compute().ctx)),rows=[[],[]];
    let i=0;
    function next(){
      if(token!==calToken)return;
      const item=batches[i].next();
      if(item.done)i++;else rows[i].push(item.value);
      $('calmsg').textContent=(rows[0].length+rows[1].length)+' / 256 window searches completed';
      if(i<2){setTimeout(next,0);return;}
      calRows=rows;calBusy=false;$('json').disabled=busy;
      $('cal').textContent='Repeat background search';$('bgcsv').disabled=false;
      $('calplots').hidden=false;
      rows.forEach((_,k)=>{
        const card=add($('calplots'),'section','','plot'),tail=estimate(k);
        add(card,'h3',(k?'B':'A')+' · '+N.networks[s.panels[k].network]);
        const hist=canvas(card,130,'net-hist');
        bars(hist,plots[k].compute().result,tail);
        const msg=tail.exceed+' / '+tail.n+' ≥ peak · adjusted tail '+pct(tail.rank);
        hist.el.setAttribute('aria-label',msg);add(card,'p',msg,'net-tail');
        add(card,'p','95% Wilson interval · '+tail.interval.map(pct).join(' to '));
        add(card,'p',tail.sourceSeconds+' s of strain · '+tail.seconds.toFixed(3)+' s searched');
      });
    }
    next();
  }
  $('cal').onclick=()=>calBusy?clearCalibration():calibration();
  $('bgcsv').onclick=()=>{
    const rows=['panel,window,gps_center,peak_snr,peak_ra,peak_dec,foreground_snr,exceeds_or_ties'];
    plots.forEach((plot,i)=>{
      const {result:r}=plot.compute();
      for(const q of estimate(i).trials)rows.push([i?'B':'A',q.window,q.gps,q.peak.rho,q.peak.ra,q.peak.dec,r.peak.rho,q.peak.rho>=r.peak.rho].join(','));
    });
    csv('network-background.csv',rows);
  };
  let results=null;
  function drawTests(){
    $('curves').replaceChildren();$('results').hidden=!results;$('export').disabled=!results;
    if(!results)return;
    results.forEach((r,i)=>{
      const card=add($('curves'),'section','','plot');
      add(card,'h3',(i?'B':'A')+' · '+N.networks[s.panels[i].network]);
      const b=canvas(card,245,'net-chart');b.reset();
      b.text('Recovered',20,26,'left',mint);b.text('Within 20°',156,26,'left',gold);b.text('Full network SNR',620,26,'right');
      for(const f of [0,.5,1]){
        b.text(100*f+'%',72,202-150*f,'right');b.line([[80,196-150*f],[612,196-150*f]],'#405471');
      }
      for(const row of r.counts.slice(1)){
        const x=80+row.target*26;
        b.text(row.target,x,224,'center');
        for(const [n,color,dx] of [[row.recovered,mint,-17],[row.localized,gold,1]]){
          const h=150*n/s.trials;b.ctx.fillStyle=color;b.ctx.fillRect(x+dx,196-h,16,h);
        }
      }
      const line='Noise controls above cut · '+r.counts[0].above+' / '+s.trials;
      add(card,'p',line);
      const table=add(card,'table');
      table.innerHTML='<thead><tr><th>Target</th><th>Above cut</th><th>Recovered</th><th>Within 20°</th></tr></thead>';
      for(const row of r.counts.slice(1)){
        const tr=add(table,'tr');for(const v of [row.target,row.above,row.recovered,row.localized])add(tr,'td',String(v));
      }
    });
  }
  function clearTests(){
    job++;busy=false;s.run=false;results=null;drawTests();
    $('run').textContent='Run recovery tests';$('progress').textContent='';$('json').disabled=calBusy;
  }
  function start(){
    clearTests();busy=true;const token=job,config=snapshot();
    const batches=plots.map(p=>N.campaign(p.compute().ctx,config,config.bayes.long?B.campaignWindow:null)),done=[];
    $('run').textContent='Cancel tests';$('json').disabled=true;
    let count=0;
    function next(){
      if(token!==job)return;
      const item=batches[done.length].next();
      if(item.done)done.push(item.value);else count+=N.levels.length;
      $('progress').textContent=count+' / '+2*s.trials*N.levels.length+' searches completed';
      if(done.length<2){setTimeout(next,0);return;}
      results=done;s.run=true;busy=false;drawTests();
      $('run').textContent='Rerun tests';$('json').disabled=calBusy;
    }
    next();
  }
  function render(){
    pending=0;if($('lab').hidden)return;
    $('space').setAttribute('aria-pressed',s.spatial);$('flat').setAttribute('aria-pressed',!s.spatial);
    $('centerA').hidden=$('centerB').hidden=!s.spatial;
    $('zoom').hidden=!s.spatial;$('zoom').textContent='Zoom · '+s.bayes.zoom+'×';
    $('plots').classList.toggle('orbit',s.spatial);
    $('key').hidden=!s.bayes.layers.includes('posterior');$('pdf').disabled=$('key').hidden;
    $('guide').textContent=(s.spatial?'Drag either sphere or use arrow keys to rotate both. ':'Click to probe both maps. RA increases to the left. ')+
      'Gold marks the highest density or score.'+(s.panels.some(p=>p.input==='inject'&&p.strength)?' Pink marks the injection.':'');
    plots.forEach(p=>p.draw());
  }
  function sync(){
    for(const k of ['ra','dec','threshold','trials'])$(k).value=s[k];
    for(const k of ['ra','dec'])$(k+'-val').textContent=s[k]+'°';
    $('long').checked=s.bayes.long;$('cut').textContent=s.threshold;plots.forEach(p=>p.sync());schedule();
  }
  function restore(state){
    N.validate(state);
    const next=structuredClone(state);
    next.bayes??={...B.defaults(),layers:['score','score']};B.validate(next.bayes);
    clearTests();clearCalibration();s=next;sync();
    if(state.run)start();
    if(s.bayes.calibrate)calibration();
  }
  function preset(panels){
    restore({...N.defaults(),panels,spatial:s.spatial,threshold:s.threshold,trials:s.trials,bayes:{...B.defaults(),long:s.bayes.long}});
  }
  $('run').onclick=()=>busy?clearTests():start();
  $('reset').onclick=()=>restore({...N.defaults(),bayes:B.defaults()});
  $('long').onchange=()=>{s.bayes.long=$('long').checked;clearTests();};
  $('virgo').onclick=()=>preset(N.defaults().panels);
  $('events').onclick=()=>{
    const [a,b]=N.defaults().panels;preset([{...a,network:'first',index:5},b]);
  };
  for(const id of ['collapse','noise'])$(id).onclick=()=>{
    const [a,b]=N.defaults().panels.map(p=>({...p,family:'fall',input:'inject',index:3,model:'plus'}));
    preset([id==='noise'?{...b,input:'noise'}:a,b]);
  };
  for(const k of ['copy','side','priors'])$(k).onclick=()=>{
    const o=s.bayes;
    restore({...s,panels:[s.panels[0],{...s.panels[0]}],run:false,bayes:{...o,calibrate:false,
      windows:[o.windows[0],o.windows[0]],sigma:k==='priors'?[3,20]:[o.sigma[0],o.sigma[0]],
      layers:k==='copy'?[o.layers[0],o.layers[0]]:[k==='side'?'score':'posterior','posterior']}});
  };
  for(const k of ['ra','dec','threshold','trials'])$(k).onchange=()=>{
    s[k]=Number($(k).value);if(k==='trials'||k==='threshold')clearTests();else clearCalibration();sync();
  };
  $('flat').onclick=()=>{s.spatial=false;schedule();};
  $('space').onclick=()=>{s.spatial=true;schedule();};
  $('zoom').onclick=()=>{s.bayes.zoom=s.bayes.zoom===4?1:s.bayes.zoom*2;schedule();};
  plots.forEach((plot,i)=>$(i?'centerB':'centerA').onclick=()=>{
    const {post,result}=plot.compute(),q=post?.map??result.peak;s.yaw=q.ra;s.pitch=q.dec;schedule();
  });
  document.getElementById('mf-network').onclick=()=>{
    const pair=MatchedView.snapshot(),note=document.getElementById('mf-network-note');
    note.hidden=true;
    if(pair.panels.some(p=>p.id==='O3GK-K1')){
      note.hidden=false;note.textContent='KAGRA has no simultaneous partner here. Choose GW150914 or GW170814 in each panel.';return;
    }
    const state=N.defaults();state.bayes=B.defaults();state.spatial=pair.spatial;
    pair.panels.forEach((p,i)=>{
      const network=p.id.startsWith('GW150914')?'first':'hlv';
      Object.assign(state.panels[i],{network,input:p.input,family:p.family,index:p.index,
        model:p.family==='nr'?'circular':'plus',strength:p.strength});
    });
    restore(state);$('mode').click();$('lab').scrollIntoView();
  };
  function report(){
    const state=snapshot();N.validate(state);
    return {format:state.revision,snapshot:state,grid:N.grid,rateHz:1024,delayRateHz:N.rate,
      bayesianGrid:{stepDeg:B.step,rows:B.height,columns:B.width,order:'South to north, RA increasing within rows, centers offset by half a cell. Density per square degree. Isotropic sky, Gaussian quadratures.'},
      method:'Earth-centered RA and Dec in degrees. One template per panel. Peak over 81 times. Slide and control offsets in 1/1024 s. Exploratory ranks only.',
      credit:'GWOSC / LIGO, Virgo and SXS:BBH:0305 via GWOSC · CC BY 4.0. Arm geometry from LALSuite.',
      panels:plots.map((p,i)=>{
        const {ctx,result,bg,post}=p.compute();
        const sources=ctx.ids.map(id=>{const {url,md5}=Strain.sets[ctx.event+'-'+id];return {id,url,md5};});
        return {sources,longSources:B.sources(ctx),result,posterior:post,background:bg,
          longBackground:calRows?estimate(i):null,campaign:results?.[i]??null};
      })};
  }
  const csv=(name,rows)=>EHTView.download(name,rows.join('\r\n')+'\r\n','text/csv');
  $('json').onclick=()=>EHTView.download('network-analysis.json',JSON.stringify(report()),'application/json');
  $('pdf').onclick=()=>{
    const rows=['panel,ra_deg,dec_deg,area_deg2,mass,density_per_deg2,in50,in90'];
    plots.forEach((p,i)=>{
      const {post}=p.compute();if(!post)return;
      B.grid.forEach((q,j)=>{
        const d=post.density[j];
        rows.push([i?'B':'A',q.ra,q.dec,q.area,post.mass[j],d,d>=post.r50.cutoff,d>=post.r90.cutoff].join(','));
      });
    });
    csv('network-posterior.csv',rows);
  };
  $('csv').onclick=()=>{
    const rows=['ra_deg,dec_deg,snr_A,snr_B'],panels=report().panels;
    N.grid.forEach((q,i)=>rows.push([q.ra,q.dec,...panels.map(p=>p.result.scores[i])].join(',')));
    csv('network-sky.csv',rows);
  };
  $('export').onclick=()=>{
    const rows=['panel,network,family,index,polarization,threshold,trial,offset_samples,gps_center,target,expected,ra,dec,phase_rad,hand,peak_snr,peak_ra,peak_dec,peak_sample,error_deg,above,recovered,localized'];
    results.forEach((r,i)=>{
      const p=s.panels[i];
      for(const t of r.rows)rows.push([i?'B':'A',p.network,p.family,p.index,p.model,s.threshold,t.trial,t.offset,t.noiseGPS,t.target,
        t.expected,t.ra,t.dec,t.phase,t.hand,t.peak.rho,t.peak.ra,t.peak.dec,t.peak.sample,t.error,t.above,t.recovered,t.localized].join(','));
    });
    csv('network-trials.csv',rows);
  };
  $('mode').addEventListener('click',schedule);
  restore(s);
  if(location.hash==='#network')$('lab').scrollIntoView();
  return {restore,snapshot,summary,record};
})();
