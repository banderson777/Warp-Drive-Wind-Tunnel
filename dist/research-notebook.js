'use strict';
const ResearchNotebook=(()=>{
  const $=id=>document.getElementById('rn-'+id),key='warp-notebook-v1';
  const fields={title:120,question:3000,notes:6000,source:1000};
  const draftKey=key+'-draft';
  let pendingDraft=null;
  function experiment(mode){
    return ({'tunnel-mode':tunnel,'tx-mode':CableView,'hil-mode':HILView,'rf-mode':AFSView,'lun-mode':LunarView,'grav-mode':GravityView,'orb-mode':OrbitView,'sol-mode':SolarView,'net-mode':NetworkView,'mf-mode':MatchedView,
      'strain-mode':StrainView,'eht-mode':EHTView,'dev-mode':DevelopmentView})[mode]||LabReplay.get(mode);
  }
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
      }else if(e.mode==='grav-mode')Gravity.validate(e.run);
      else if(e.mode==='orb-mode')Orbits.validate(e.run);
      else if(e.mode==='sol-mode')Solar.validate(e.run);
      else if(e.mode==='tx-mode'){
        AFSCable.check(e.run);
        if(typeof e.result!=='string'||e.result.length>2000)throw Error('Invalid TX summary.');
      }
      else if(e.mode==='hil-mode'){
        AFSBench.checkReport(e.run);
        if(typeof e.result!=='string'||e.result.length>2000)throw Error('Invalid receiver summary.');
      }
      else if(e.mode==='rf-mode'){
        AFSRF.validate(e.run);
        if(typeof e.result!=='string'||e.result.length>2000)throw Error('Invalid RF summary.');
      }
      else if(e.mode==='lun-mode'){
        Lunar.validate(e.run);
        if(typeof e.result!=='string'||e.result.length>2000)throw Error('Invalid lunar summary.');
      }
      else if(e.mode==='dev-mode')Development.analyze(e.run);
      else if(e.run!==null)LabReplay.get(e.mode).validate(e.run);
    }
    return book.entries;
  }
  function persist(items,msg,clearDraft=false){
    const text=pack(items);
    validate(text);
    if(Accounts.data){
      Accounts.data.entries=items;
      if(clearDraft){draft(null);Accounts.data.draft=null;}
      entries=items;list();status('Saving…');
      Accounts.save().then(()=>status(msg),failure);
      return;
    }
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
    if(clearDraft){
      draft(null);
      if(storage)try{localStorage.removeItem(draftKey);}catch{storage=false;}
    }
    status(msg+(storage?'':' Browser storage unavailable. Export before closing.'));
    list();
  }
  function failure(error){
    status('Changes in memory only. Export before closing. '+error.message);
  }
  function draft(e){
    for(const k of Object.keys(fields))$(k).value=e?.[k]||'';
    current=e?.mode||active().id;
    pendingDraft=e;
    $('resume').hidden=!e?.run;
  }
  function saveDraft(){
    const values=Object.fromEntries(Object.keys(fields).map(k=>[k,$(k).value]));
    let run=null;
    const mode=active().id;
    try{
      run=structuredClone(experiment(mode).snapshot());
      if(mode==='dev-mode')Development.analyze(run);
      else LabReplay.get(mode)?.validate(run);
    }catch{run=null;} // Text remains recoverable while lab inputs are invalid.
    pendingDraft=Object.values(values).some(Boolean)?{...values,mode,run}:null;
    current=mode;$('resume').hidden=!pendingDraft?.run;
    if(Accounts.data){
      Accounts.data.draft=pendingDraft;
      Accounts.save(true).catch(failure);
    }else try{
      if(pendingDraft)localStorage.setItem(draftKey,JSON.stringify(pendingDraft));
      else localStorage.removeItem(draftKey);
    }catch(error){failure(error);}
  }
  function context(){
    const mode=active();
    $('context').textContent=mode.textContent+' · Drafts autosave as you type. Saving captures current settings for replay.';
  }
  async function reopen(e){
    if(busy)return;
    if(Object.keys(fields).some(k=>$(k).value&&$(k).value!==e[k])&&!confirm('Replace the current draft with this saved entry?'))return;
    busy=true;
    try{
      if(e.run)await experiment(e.mode).restore(e.run);
      modes.get(e.mode).click();draft(e);saveDraft();context();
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
    const query=$('search').value.trim().toLowerCase();
    if(undo)button(box,'Undo last removal',()=>{
      const item=undo;undo=null;
      try{persist([item,...entries],'Entry restored.');}catch(error){undo=item;list();status(error.message);}
    });
    $('export').disabled=!entries.length;
    const results=entries.filter(e=>[modes.get(e.mode).textContent,e.title,e.notes,e.question,e.source,e.date,
      (e.mode==='lun-mode'||e.mode==='rf-mode'||e.mode==='hil-mode'||e.mode==='tx-mode')?e.result:e.mode==='dev-mode'?Development.paths[e.run.path].title:e.mode==='grav-mode'?Gravity.models[e.run.body].name:''].join(' ').toLowerCase().includes(query));
    if(!results.length)box.append(entries.length?'No matches.':'No entries yet.');
    for(const e of results){
      const row=document.createElement('details'),label=document.createElement('summary');label.textContent=e.title;
      row.append(label);box.append(row);
      const line=s=>{const el=document.createElement('p');el.textContent=s;row.append(el);};
      line(modes.get(e.mode).textContent+' · '+new Date(e.date).toLocaleString());
      if(e.mode==='grav-mode')line(GravityView.summary(e.run));
      if(e.mode==='orb-mode')line(OrbitView.summary(e.run));
      if(e.mode==='sol-mode')line(SolarView.summary(e.run));
      if(e.mode==='lun-mode'||e.mode==='rf-mode'||e.mode==='hil-mode'||e.mode==='tx-mode')line(e.result);
      if(e.mode==='dev-mode'){
        const a=Development.analyze(e.run);
        line(a.title+' · '+a.columns[1]+' = '+a.selected[1].toPrecision(6)+' · '+a.observed.length+' comparison pairs');
      }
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
      if(Accounts.data&&Accounts.share)button(actions,'Share',()=>Accounts.share(e));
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
      const run=structuredClone(experiment(mode).snapshot());
      const e={mode,date:new Date().toISOString(),run};
      if(mode==='net-mode')e.result=NetworkView.record();
      if(mode==='tx-mode')e.result=CableView.record();
      if(mode==='hil-mode')e.result=HILView.record();
      if(mode==='rf-mode')e.result=AFSView.record();
      if(mode==='lun-mode')e.result=LunarView.record();
      for(const k of Object.keys(fields))e[k]=$(k).value.trim();
      if(!e.title)throw Error('Give the entry a title.');
      $('search').value='';
      persist([e,...entries],'Entry saved.',true);
    }catch(error){status(error.message);}
  };
  $('form').oninput=saveDraft;
  $('search').oninput=list;
  $('resume').onclick=()=>{if(pendingDraft)reopen(pendingDraft);};
  $('clear').onclick=()=>{draft(null);saveDraft();status('Draft cleared.');};
  $('close').onclick=()=>$('dialog').close();
  $('open').onclick=open;document.getElementById('eht-log').onclick=open;
  document.getElementById('strain-log').onclick=open;
  document.getElementById('mf-log').onclick=open;
  document.getElementById('net-log').onclick=open;
  document.getElementById('dev-log').onclick=open;
  $('export').onclick=()=>EHTView.download('research-notebook.json',pack(entries),'application/json');
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async event=>{
    const file=event.target.files[0];event.target.value='';
    if(!file)return;
    try{
      if(file.size>4000000)throw Error('File too large.');
      const account=Accounts.data;
      const added=validate(await file.text());
      if(account!==Accounts.data)throw Error('Account changed.');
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
  try{
    const saved=JSON.parse(localStorage.getItem(draftKey));
    if(saved&&modes.has(saved.mode))draft(saved);
  }catch{status('Could not read draft.');}
  window.addEventListener('storage',event=>{
    if(Accounts.data||!storage||(event.key!==key&&event.key!==null))return;
    try{
      const text=localStorage.getItem(key);entries=text?validate(text):[];stored=text;undo=null;list();
      status('Notebook refreshed from another tab.');
    }catch{status('Could not read notebook changes from another tab.');}
  });
  list();
  function prepareAccount(data,user){
    const book=validate(pack(data.entries));
    if(data.draft&&(!modes.has(data.draft.mode)||Object.entries(fields).some(([k,n])=>typeof data.draft[k]!=='string'||data.draft[k].length>n)))throw Error('Invalid draft.');
    const profile=p=>p?WarpEquations.create(p.family,p.formulas):WarpEquations.create('alcubierre',WarpEquations.defaults.alcubierre);
    const a=profile(data.profiles.A),b=profile(data.profiles.B);
    return ()=>{
      if(transaction)transaction.abort();
      custom=a;customB=b;loadEditor(a.family,a.formulas);queue();
      entries=book;undo=null;storage=true;$('search').value='';draft(data.draft);list();
      $('account').textContent=user+' · Encrypted notebook';
      $('policy').textContent=(Accounts.share?'Your notebook syncs to the server. Open your account for backups and sharing. ':'Your notebook is encrypted in this browser. ')+'JSON exports are unencrypted.';
      context();status('Signed in. Resume a draft or replay a saved entry.');
    };
  }
  function cite(ref){
    open();
    const source=$('source'),next=[source.value,ref].filter(Boolean).join(' | ');
    if(next.length>fields.source)return status('References full. Save this entry or start a new draft.');
    if(!source.value.includes(ref)){source.value=next;saveDraft();}
  }
  function importShared(entry){
    const [item]=validate(pack([entry]));
    if(entries.some(e=>JSON.stringify(e)===JSON.stringify(item)))throw Error('Already in your notebook.');
    $('search').value='';persist([item,...entries],'Shared entry copied.');
  }
  return {prepareAccount,importShared,cite,registerTunnel:(snapshot,restore)=>{tunnel={snapshot,restore};}};
})();
