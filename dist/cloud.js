'use strict';
// Hosted identity is supplied by Sites. Notebook plaintext and passwords stay in this tab.
function CloudAccounts(){
  const $=id=>document.getElementById(id),dialog=$('cloud-panel'),box=$('cloud-content');
  const utf8=new TextEncoder(),decode=new TextDecoder();
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  function encode(data){
    const buf=new Uint8Array(data);let s='';
    for(let i=0;i<buf.length;i+=8192)s+=String.fromCharCode(...buf.subarray(i,i+8192));
    return btoa(s);
  }
  const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const aes=raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
  async function derive(password,salt){
    const material=await crypto.subtle.importKey('raw',utf8.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},material,
      {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function seal(key,label,plain){
    const iv=random(12);
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf8.encode(label)},key,plain);
    return {iv:encode(iv),cipher:encode(cipher)};
  }
  async function decrypt(key,label,record){
    const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(record.iv),additionalData:utf8.encode(label)},key,bytes(record.cipher));
    return new Uint8Array(data);
  }
  async function protect(handle,password,master){
    const salt=random(16),code=random(32);
    const envelopes={salt:encode(salt),
      password:await seal(await derive(password,salt),handle+'/password',master),
      recovery:await seal(await aes(code),handle+'/recovery',master)};
    return {envelopes,code:encode(code)};
  }
  let session=null,pending=Promise.resolve(),dirty=false,busy=false,operation=0;
  const message=s=>{$('cloud-message').textContent=s;};
  const report=e=>message(e.message);
  async function request(path,body){
    const res=await fetch('/api/'+path,{cache:'no-store',credentials:'same-origin',...body?{
      method:'POST',headers:{'Content-Type':'application/json','X-Research-Request':'1'},body:JSON.stringify(body)
    }:{}});
    const data=await res.json();
    if(!res.ok)throw Error(data.error||'Server request failed.');
    return data;
  }
  const call=(path,data={})=>request(path,{...data,token:session.token});
  const encryptData=(s,text)=>seal(s.key,s.handle+'/data',utf8.encode(text));
  async function read(s,revision){
    const {blob}=await request('read',{token:s.token,revision});
    return JSON.parse(decode.decode(await decrypt(s.key,s.handle+'/data',blob)));
  }
  function save(draftOnly=false){
    const s=session,seq=++operation;
    dirty=true;$('account-open').textContent='Syncing…';
    const job=pending.catch(()=>{}).then(async()=>{
      if(draftOnly){
        if(seq!==operation)return;
        await new Promise(resolve=>setTimeout(resolve,650));
        if(seq!==operation)return;
      }
      const blob=await encryptData(s,JSON.stringify(s.data));
      const result=await call('save',{revision:s.revision,blob});
      s.revision=result.revision;
    });
    pending=job;
    job.then(()=>{
      if(job===pending){dirty=false;$('account-open').textContent=s.handle+' · Account';}
    },()=>{$('account-open').textContent='Sync failed';});
    return job;
  }
  function element(tag,text,parent=box){
    const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n;
  }
  function show(title){
    box.replaceChildren();message('');$('cloud-heading').textContent=title;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  async function guard(fn){
    if(busy)return;
    busy=true;$('cloud-close').disabled=true;message('');
    try{await fn();}catch(e){report(e);}
    finally{busy=false;$('cloud-close').disabled=false;}
  }
  function button(text,fn,parent){
    const b=element('button',text,parent);b.type='button';b.onclick=()=>guard(fn);return b;
  }
  function link(text,path){
    const a=element('a',text);
    a.href='/'+path+'-with-chatgpt?return_to='+encodeURIComponent(path==='signin'?'/?unlock=1':'/');
    a.target='_top';return a;
  }
  function input(form,name,id,type='text'){
    const label=element('label',name,form),n=element('input',undefined,label);
    Object.assign(n,{id,type,required:true});return n;
  }
  function showCode(code){
    show('Save your recovery code');
    element('p','Keep this code in a password manager. You need it and the same ChatGPT identity to reset your notebook password. Each reset replaces the previous code. We cannot recover a lost password without this code.');
    element('code',code).id='recovery-code';
    button('Download recovery code',()=>EHTView.download('warp-recovery.txt','Gravitational Research Platform\nUser ID '+session.handle+'\nRecovery code\n'+code+'\n','text/plain'));
    button('I saved it',()=>dialog.close());
  }
  async function localFile(file,id,password){
    if(file.size>8000000)throw Error('Local backup too large.');
    try{
      const {format,record,id:label}=JSON.parse(await file.text());
      if(format!=='warp-account-v1'||label!=='warp-account-v1:'+id)throw Error();
      return JSON.parse(decode.decode(await decrypt(await derive(password,bytes(record.salt)),label,record)));
    }catch{throw Error('Check your encrypted local backup, original user ID and local password.');}
  }
  function credentials(account,reset=false){
    const create=!account;
    show(create?'Create research account':reset?'Recover notebook':'Unlock notebook');
    element('p',create?'Choose a unique research user ID for sharing. Sign in with this same ChatGPT identity on your other devices. Guest data stays on this device.':
      'Your research ID is '+account.handle+'. '+(reset?'Enter the saved recovery code and a new password.':'Unlock your server notebook or close to continue as a guest.'));
    const form=element('form'),name=create?input(form,'Research user ID · 3–40 letters, digits, dots, _ or -','cloud-id'):null;
    if(name)name.autocomplete='username';
    const recovery=reset?input(form,'Recovery code','cloud-recovery','password'):null;
    const pass=input(form,'Notebook password · at least 14 characters','cloud-password','password');
    pass.minLength=14;pass.autocomplete=create||reset?'new-password':'current-password';
    const confirmPass=create||reset?input(form,'Confirm password','cloud-confirm','password'):null;
    if(confirmPass)confirmPass.autocomplete='new-password';
    let file,legacy,old;
    if(create){
      const section=element('details',undefined,form);element('summary','Bring an encrypted local backup',section);
      file=input(section,'Optional local account JSON','legacy-file','file');file.required=false;
      legacy=input(section,'Original local user ID','legacy-name');legacy.required=false;
      old=input(section,'Original local password','legacy-pass','password');old.required=false;
    }
    const submit=element('button',create?'Create account':reset?'Reset password':'Unlock',form);submit.id='cloud-submit';
    if(!create)button(reset?'Back to unlock':'Forgot password?',()=>credentials(account,!reset));
    link('Switch ChatGPT identity','signout');
    form.onsubmit=e=>{
      e.preventDefault();
      guard(async()=>{
        const handle=create?name.value.trim().toLowerCase():account.handle,password=pass.value;
        if(!/^[a-z0-9._-]{3,40}$/.test(handle))throw Error('Choose a valid research ID.');
        if([...password].length<14)throw Error('Use at least 14 characters.');
        if(confirmPass&&confirmPass.value!==password)throw Error('Passwords do not match.');
        message('Opening notebook…');
        let master;
        if(create)master=random(64);
        else try{
          const keys=account.envelopes;
          master=reset?await decrypt(await aes(bytes(recovery.value.trim())),handle+'/recovery',keys.recovery):
            await decrypt(await derive(password,bytes(keys.salt)),handle+'/password',keys.password);
        }catch{throw Error(reset?'Invalid recovery code.':'Incorrect notebook password.');}
        const s={handle,key:await aes(master.slice(0,32)),token:encode(master.slice(32)),revision:account?.revision};
        s.data=create?(file.files[0]?await localFile(file.files[0],legacy.value.trim().toLowerCase(),old.value):
          {entries:[],profiles:{},draft:null}):await read(s,s.revision);
        const unlock=ResearchNotebook.prepareAccount(s.data,handle);
        let code;
        if(create||reset){
          if(reset)master.set(random(32),32);
          const wrapped=await protect(handle,password,master);code=wrapped.code;
          const newToken=encode(master.slice(32));
          const result=await request(create?'register':'reset',{handle,token:s.token,newToken,revision:s.revision,
            envelopes:wrapped.envelopes,blob:await encryptData(s,JSON.stringify(s.data))});
          s.token=newToken;s.revision=result.revision;
        }
        session=s;unlock();$('account-open').textContent=handle+' · Account';
        if(code)showCode(code);else dialog.close();
      });
    };
  }
  function share(entry){
    show('Share selected entry');
    element('strong',entry.title);
    element('p','The recipient can view and copy this snapshot, including notes, references, measurements and settings. Shared copies are readable by the server. Revoking stops future access to the share. Copies already saved remain.');
    const id=input(box,'Recipient research user ID','share-to');
    button('Share entry',async()=>{
      const to=id.value.trim().toLowerCase();
      await call('share',{to,entry});show('Shared with '+to);element('p','Manage access from your account under Sent.');
    }).id='send-share';
  }
  async function dashboard(){
    const s=session;
    show(s.handle+' · Account');
    element('p','Notebook, draft and applied equations sync when saved. Lock this tab before leaving a shared device.');
    button('Lock notebook',async()=>{
      try{await pending;}catch{if(!confirm('Unsynced changes will be lost. Export your entries first. Lock anyway?'))return;}
      dirty=false;location.reload();
    });
    const signout=link('Sign out of ChatGPT on this site','signout');
    signout.onclick=e=>{if(dirty){e.preventDefault();message('Wait for sync or export your work and lock the notebook first.');}};
    button('Refresh',dashboard);
    try{await pending;}catch(e){report(e);button('Retry sync',async()=>{await save();await dashboard();});}
    const lists=await call('list');
    for(const [kind,title] of [['inbox','Shared with me'],['outbox','Sent'],['history','Automatic backups']]){
      element('h3',title);
      if(kind==='history')element('p','Up to 20 previous saves, including drafts. Restoring creates a new version and keeps the current one in history.');
      if(!lists[kind].length)element('p','None yet.');
      for(const item of lists[kind]){
        const row=element('div',undefined);row.className='cloud-row';
        const date=new Date(item.saved||item.created).toLocaleString();
        if(kind==='history'){
          element('span',date,row);
          button('Restore',async()=>{
            if(!confirm('Restore the entire notebook, draft and applied equations from '+date+'?'))return;
            await pending;
            const data=await read(s,item.revision),apply=ResearchNotebook.prepareAccount(data,s.handle);
            const blob=await encryptData(s,JSON.stringify(data));
            const result=await call('save',{revision:s.revision,blob});
            s.data=data;s.revision=result.revision;apply();dialog.close();
          },row);
        }else{
          element('span',item.title+' · '+(kind==='inbox'?'from ':'to ')+item.handle+' · '+date,row);
          if(kind==='inbox')button('Review',async()=>{
            const {entry}=await call('receive',{id:item.id});
            show('From '+item.handle);element('strong',item.title);
            if((entry.mode==='lun-mode'||entry.mode==='rf-mode'||entry.mode==='hil-mode'||entry.mode==='tx-mode')&&typeof entry.result==='string')element('p',entry.result);
            for(const field of ['question','notes','source'])if(typeof entry[field]==='string')element('p',entry[field]);
            const details=element('details');element('summary','Experiment settings',details);
            element('pre',JSON.stringify(entry.run,null,2),details);
            button('Copy to notebook',async()=>{
              ResearchNotebook.importShared(entry);await pending;dialog.close();
              if(!$('rn-dialog').open)$('rn-open').click();
            });
            button('Back',dashboard);
          },row);
          button(kind==='inbox'?'Dismiss':'Revoke',async()=>{await call('remove',{id:item.id});await dashboard();},row);
        }
      }
    }
  }
  function open(){
    guard(async()=>{
      if(session)return dashboard();
      show('Research account');message('Checking sign-in…');
      const info=await request('account');message('');
      if(info.signedIn)return credentials(info.account);
      element('p','Sign in to create or unlock a synchronized notebook with automatic backups and private sharing. A separate notebook password protects your research.');
      link('Sign in with ChatGPT','signin');
      button('Continue as guest',()=>dialog.close());
      element('p','Guest research stays in this browser. Export a notebook backup before switching devices.');
    });
  }
  $('cloud-close').onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(busy)e.preventDefault();};
  dialog.onclose=()=>box.replaceChildren();
  $('account-open').onclick=$('rn-account').onclick=open;
  if(new URLSearchParams(location.search).get('unlock')==='1'){
    history.replaceState(null,'',location.pathname+location.hash);
    window.addEventListener('DOMContentLoaded',open,{once:true});
  }
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
  window.addEventListener('pageshow',e=>{if(e.persisted&&session)location.reload();});
  return {get data(){return session?.data;},save,share};
}
