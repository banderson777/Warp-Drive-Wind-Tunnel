'use strict';
const ResearchNotebook=(()=>{
  const $=id=>document.getElementById('rn-'+id),key='warp-notebook-v1';
  const fields={title:120,question:3000,notes:6000,source:1000};
  const modes=new Map([...document.querySelectorAll('#observatory button[id$="-mode"]')].map(b=>[b.id,b]));
  let stored=null,tunnel,entries=[],storage=true,current='',undo=null,busy=false;
  const status=text=>{$('status').textContent=text;};
  const active=()=>[...modes.values()].find(b=>b.getAttribute('aria-pressed')==='true');
  function pack(items){return JSON.stringify({format:key,entries:items});}
  function validate(text){
    if(text.length>1000000)throw Error('Notebook exceeds the import limit.');
    const book=JSON.parse(text);
    if(book?.format!==key||!Array.isArray(book.entries)||book.entries.length>200)throw Error('Expected a version 1 research notebook.');
    for(const e of book.entries){
      if(!modes.has(e?.mode)||typeof e.date!=='string'||!Number.isFinite(Date.parse(e.date))||
         Object.entries(fields).some(([name,n])=>typeof e[name]!=='string'||e[name].length>n)||!e.title.trim())throw Error('Invalid notebook entry.');
      if(e.mode==='eht-mode')EHT.validate(e.run);
      else if(e.mode==='strain-mode')Strain.validate(e.run);
      else if(e.mode==='mf-mode')Matched.validate(e.run);
      else if(e.mode==='net-mode'){
        GWNetwork.validate(e.run);
        if(e.run.bayes!==undefined)Bayes.validate(e.run.bayes);
        if(typeof e.result!=='string'||e.result.length>1500)throw Error('Invalid network summary.');
      }
      else if(e.mode==='tunnel-mode'){
        if(e.run?.format!=='warp-drive-wind-tunnel'||e.run.version!==1||JSON.stringify(e.run).length>32000)
          throw Error('Incompatible tunnel experiment.');
      }else if(e.run!==null)throw Error('Unexpected experiment type.');
    }
    return book.entries;
  }
  function persist(items,msg){
    const text=pack(items);
    validate(text);
    if(storage){
      let latest;
      try{latest=localStorage.getItem(key);}catch{storage=false;}
      if(storage&&latest!==stored){
        entries=latest?validate(latest):[];stored=latest;list();
        throw Error('Notebook changed in another tab. Entries refreshed. Review them and try again.');
      }
      if(storage)try{localStorage.setItem(key,text);stored=text;}catch{storage=false;}
    }
    entries=items;
    status(msg+(storage?'':' Browser storage unavailable. Export before closing.'));
    list();
  }
  function draft(e){
    for(const k of Object.keys(fields))$(k).value=e?.[k]||'';
    current=active().id;
  }
  function context(){
    const mode=active();
    const isRun=['tunnel-mode','eht-mode','strain-mode','mf-mode','net-mode'].includes(mode.id);
    $('context').textContent=mode.textContent+' · '+(isRun?'Saving captures current settings for replay.':'Text entry with workspace link. Export this lab’s data separately.');
  }
  async function reopen(e){
    if(busy)return;
    if(Object.keys(fields).some(k=>$(k).value&&$(k).value!==e[k])&&!confirm('Replace the current draft with this saved entry?'))return;
    busy=true;
    try{
      if(e.mode==='eht-mode')EHTView.restore(e.run);
      if(e.mode==='strain-mode')StrainView.restore(e.run);
      if(e.mode==='mf-mode')MatchedView.restore(e.run);
      if(e.mode==='net-mode')NetworkView.restore(e.run);
      if(e.mode==='tunnel-mode')await tunnel.restore(e.run);
      modes.get(e.mode).click();draft(e);context();
      $('dialog').close();document.getElementById('observatory').scrollIntoView();
      status('Entry opened. Saving again creates a new entry.');
    }catch{status('Could not replay these settings. Check the experiment version.');}
    finally{busy=false;}
  }
  function button(parent,text,fn){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;parent.append(b);
  }
  function list(){
    const box=$('list');box.replaceChildren();
    if(undo)button(box,'Undo last removal',()=>{
      const item=undo;undo=null;
      try{persist([item,...entries],'Entry restored.');}catch(error){undo=item;list();status(error.message);}
    });
    $('export').disabled=!entries.length;
    if(!entries.length)box.append('No entries yet.');
    for(const e of entries){
      const row=document.createElement('details'),label=document.createElement('summary');label.textContent=e.title;
      row.append(label);box.append(row);
      const line=s=>{const el=document.createElement('p');el.textContent=s;row.append(el);};
      line(modes.get(e.mode).textContent+' · '+new Date(e.date).toLocaleString());
      if(e.mode==='strain-mode')line(StrainView.summary(e.run));
      if(e.mode==='mf-mode')line(MatchedView.summary(e.run));
      if(e.mode==='net-mode'){
        line(NetworkView.summary(e.run));
        line('Recorded results · '+e.result);
      }
      if(e.mode==='eht-mode')line(e.run.panels.map((p,i)=>{
        const {rms,set}=EHT.solve(p);
        return (i?'B':'A')+' · '+EHT.names[p.model]+' · MJD '+set.mjd+' · '+set.ghz+' GHz · RMS '+rms.toPrecision(4)+' Jy';
      }).join('\n'));
      for(const k of ['question','notes','source'])if(e[k])line(e[k]);
      const actions=document.createElement('div');actions.className='rn-actions';row.append(actions);
      button(actions,e.run?'Replay & open':'Open workspace',()=>reopen(e));
      button(actions,'Remove',()=>{
        try{undo=e;persist(entries.filter(item=>item!==e),'Entry removed.');}
        catch(error){undo=null;list();status(error.message);}
      });
    }
  }
  function open(){
    const mode=active().id;
    if(current!==mode&&Object.keys(fields).some(k=>$(k).value)){
      status('Draft retained from another workspace. Saving will use the active workspace.');
    }else status(storage?'':'Storage unavailable or unreadable. Export before closing.');
    context();$('dialog').showModal();
  }
  $('form').onsubmit=event=>{
    event.preventDefault();
    if(busy)return;
    const mode=active().id;
    try{
      const run=mode==='net-mode'?NetworkView.snapshot():mode==='mf-mode'?MatchedView.snapshot():mode==='strain-mode'?StrainView.snapshot():mode==='eht-mode'?EHTView.snapshot():mode==='tunnel-mode'?structuredClone(tunnel.snapshot()):null;
      const e={mode,date:new Date().toISOString(),run};
      if(mode==='net-mode')e.result=NetworkView.record();
      for(const k of Object.keys(fields))e[k]=$(k).value.trim();
      if(!e.title)throw Error('Give the entry a title.');
      persist([e,...entries],'Entry saved.');draft(null);
    }catch(error){status(error.message);}
  };
  $('clear').onclick=()=>{draft(null);status('Draft cleared.');};
  $('close').onclick=()=>$('dialog').close();
  $('open').onclick=open;document.getElementById('eht-log').onclick=open;
  document.getElementById('strain-log').onclick=open;
  document.getElementById('mf-log').onclick=open;
  document.getElementById('net-log').onclick=open;
  $('export').onclick=()=>EHTView.download('research-notebook.json',pack(entries),'application/json');
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async event=>{
    const file=event.target.files[0];event.target.value='';
    if(!file)return;
    try{
      if(file.size>4000000)throw Error('File too large.');
      const added=validate(await file.text());
      const seen=new Set(entries.map(e=>JSON.stringify(e)));
      const unique=added.filter(e=>{
        const id=JSON.stringify(e);
        if(seen.has(id))return false;
        seen.add(id);return true;
      });
      persist([...unique,...entries],unique.length+' entries imported.');
    }catch{status('Import failed. Check notebook version, entry limits and settings.');}
  };
  try{stored=localStorage.getItem(key);if(stored)entries=validate(stored);}catch{storage=false;}
  window.addEventListener('storage',event=>{
    if(!storage||(event.key!==key&&event.key!==null))return;
    try{
      const text=localStorage.getItem(key);entries=text?validate(text):[];stored=text;undo=null;list();
      status('Notebook refreshed from another tab.');
    }catch{status('Could not read notebook changes from another tab.');}
  });
  list();
  return {registerTunnel:(snapshot,restore)=>{tunnel={snapshot,restore};}};
})();
