'use strict';
const Accounts=document.querySelector('meta[name="research-server"]')?CloudAccounts():(()=>{
  const $=id=>document.getElementById(id),dialog=$('account'),form=$('account-form');
  const encoder=new TextEncoder();
  const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
  function encode(buffer){
    const u=new Uint8Array(buffer);
    if(u.toBase64)return u.toBase64();
    let binary='';
    for(let i=0;i<u.length;i+=8192)binary+=String.fromCharCode(...u.subarray(i,i+8192));
    return btoa(binary);
  }
  const decode=s=>Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  let session=null,creating=false,pending=Promise.resolve(),unsaved=false;
  async function derive(password,salt){
    const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},material,
      {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function seal(s,plain){
    const iv=bytes(12);
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(s.id)},s.key,encoder.encode(plain));
    return {salt:encode(s.salt),iv:encode(iv),cipher:encode(cipher)};
  }
  function commit(s,plain){
    return navigator.locks.request(s.id,async()=>{
      if(localStorage.getItem(s.id)!==s.stored)throw Error('Account changed in another tab. Export your entries here before reloading.');
      const value=JSON.stringify(await seal(s,plain));
      localStorage.setItem(s.id,value);
      s.stored=value;
    });
  }
  function save(){
    const s=session,plain=JSON.stringify(s.data);
    unsaved=true;
    const task=pending.catch(()=>{}).then(()=>commit(s,plain));
    pending=task;
    task.then(()=>{if(pending===task)unsaved=false;},()=>{});
    return task;
  }
  function toggle(create){
    creating=create;
    $('account-file').value='';
    $('account-restore').open=false;
    $('account-restore').hidden=create;
    $('confirm-label').hidden=!create;
    $('confirm-password').required=create;
    $('password').autocomplete=create?'new-password':'current-password';
    $('account-submit').textContent=create?'Create account':'Sign in';
    $('account-switch').textContent=create?'Sign in':'Create account';
    $('account-status').textContent='';
  }
  function open(){
    form.reset();toggle(false);
    form.hidden=!!session;$('account-info').hidden=!session;
    dialog.showModal();
  }
  $('account-open').onclick=$('rn-account').onclick=open;
  $('account-switch').onclick=()=>toggle(!creating);
  $('account-restore').ontoggle=()=>{if(!$('account-restore').open)$('account-file').value='';};
  $('account-backup').onclick=async()=>{
    try{
      const record=await seal(session,JSON.stringify(session.data));
      EHTView.download('warp-account.json',JSON.stringify({format:'warp-account-v1',id:session.id,record}),'application/json');
    }catch(e){$('account-status').textContent='Could not back up account. '+e.message;}
  };
  $('account-close').onclick=()=>dialog.close();
  dialog.onclose=()=>form.reset();
  dialog.oncancel=e=>{if($('account-submit').disabled)e.preventDefault();};
  form.onsubmit=async event=>{
    event.preventDefault();
    if($('account-submit').disabled)return;
    const user=$('user-id').value.toLowerCase(),password=$('password').value;
    const message=text=>{$('account-status').textContent=text;};
    if(!crypto.subtle||!navigator.locks)return message('Use HTTPS or localhost in a browser with Web Crypto and Web Locks.');
    if(!/^[a-z0-9._-]{3,40}$/.test(user))return message('Use 3–40 letters, digits, dots, underscores or hyphens.');
    if(Array.from(password).length<14)return message('Use at least 14 characters.');
    if(creating&&password!==$('confirm-password').value)return message('Passwords do not match.');
    const id='warp-account-v1:'+user;
    const controls=[...form.elements,$('account-close')];
    controls.forEach(n=>n.disabled=true);message('Opening local notebook…');
    try{
      const stored=localStorage.getItem(id);
      const file=$('account-file').files[0];
      if((creating||file)&&stored!==null)return message('This user ID already exists in this browser.');
      let record=stored?JSON.parse(stored):null;
      if(file){
        if(file.size>8000000)return message('Backup too large.');
        const backup=JSON.parse(await file.text());
        if(backup?.format!=='warp-account-v1'||backup.id!==id||!backup.record)return message('Check the backup format and original user ID.');
        record=backup.record;
      }
      const salt=record?decode(record.salt):bytes(16),key=await derive(password,salt);
      const next={id,key,salt,stored,data:{entries:[],draft:null,profiles:{}}};
      if(!creating){
        if(!record)return message('Incorrect user ID or password.');
        let plain;
        try{
          plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(record.iv),additionalData:encoder.encode(id)},key,decode(record.cipher));
        }catch{return message('Incorrect user ID or password, or damaged account data.');}
        next.data=JSON.parse(new TextDecoder().decode(plain));
      }
      const unlock=ResearchNotebook.prepareAccount(next.data,user);
      if(creating||file)await commit(next,JSON.stringify(next.data));
      unlock();
      session=next;
      $('account-open').textContent=user+' · Account';
      $('account-user').textContent='Signed in as '+user;
      dialog.close();
    }catch(e){message('Could not open local account. '+e.message);}
    finally{controls.forEach(n=>n.disabled=false);}
  };
  $('sign-out').onclick=async()=>{
    try{await pending;}
    catch{
      if(!confirm('Some changes were not stored. Sign out and discard unsaved changes? Cancel to export first.'))return;
    }
    unsaved=false;
    location.reload();
  };
  window.addEventListener('beforeunload',e=>{
    if(unsaved){e.preventDefault();e.returnValue=true;}
  });
  window.addEventListener('pageshow',e=>{if(e.persisted&&session)location.reload();});
  return {get data(){return session?.data;},save};
})();
