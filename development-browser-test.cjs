'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  const p=await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:980}});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e);console.error(e);});
  p.setDefaultTimeout(12000);
  const click=id=>p.click('#'+id);
  const download=async id=>{
    const [file]=await Promise.all([p.waitForEvent('download'),click(id)]);
    return fs.readFileSync(await file.path(),'utf8');
  };
  const password='a test phrase!';
  async function login(user,create=false){
    await click('account-open');
    if(create)await click('account-switch');
    await p.fill('#user-id',user);
    await p.fill('#password',password);
    if(create)await p.fill('#confirm-password',password);
    await click('account-submit');
    await p.waitForSelector('#account',{state:'hidden'});
  }
  async function logout(){
    await click('account-open');
    await Promise.all([p.waitForEvent('load'),click('sign-out')]);
  }
  try{
    await p.goto(pathToFileURL(__dirname+'/dist/index.html').href+'#development');
    await p.fill('#dev-param-baseline','1');
    assert.match(await p.innerText('#dev-stats'),/0.4994/);
    if(process.env.PREVIEW)await p.locator('#dev-lab').screenshot({path:process.env.PREVIEW});
    await click('dev-log');await p.fill('#rn-title','Guest');await click('rn-save');await click('rn-close');
    await click('account-open');await click('account-switch');
    await p.fill('#user-id','Alice');
    await p.fill('#password',password.slice(1));await p.fill('#confirm-password',password.slice(1));
    await click('account-submit');
    assert.ok(await p.isVisible('#account'));
    await click('account-close');
    await login('Alice',true);
    await p.fill('#expression-f','exp(-1.113*(r/R)^2)');
    await p.click('#equation-form button[type=submit]:first-child');
    await p.locator('#equation-status').filter({hasText:'Applied to the tunnel'}).waitFor();
    await click('dev-mode');
    await p.selectOption('#dev-track','clock');
    await p.setInputFiles('#dev-file',{name:'pairs.csv',mimeType:'text/csv',buffer:Buffer.from('1,1e-16\n2,2e-16')});
    await p.waitForFunction(()=>document.getElementById('dev-data').value.includes('2e-16'));
    assert.equal(JSON.parse(await download('dev-json')).observed.length,2);
    assert.equal((await download('dev-csv')).trim().split('\n').length,105);
    await p.selectOption('#dev-track','flow');await p.selectOption('#dev-track','clock');
    assert.equal(await p.inputValue('#dev-data'),'1,1e-16\n2,2e-16');
    await p.locator('#dev-papers button').first().click();
    assert.match(await p.inputValue('#rn-source'),/2109.12238/);
    assert.equal(await p.locator('#rn-list summary').count(),0);
    await p.fill('#rn-title','Private clock');await click('rn-save');
    await p.getByText('Entry saved.',{exact:true}).waitFor();
    const backup=await download('rn-export');
    await p.fill('#rn-title','Unfinished');
    await click('rn-close');await click('account-open');
    const encrypted=await download('account-backup');
    assert.doesNotMatch(encrypted,/Private clock|Unfinished|a test phrase!|1\.113/);
    await click('account-close');await logout();
    assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(localStorage)),/Private clock|Unfinished|a test phrase!|1\.113/);
    const fresh=await browser.newPage({reducedMotion:'reduce'});
    fresh.setDefaultTimeout(12000);
    await fresh.goto(p.url());await fresh.click('#account-open');
    await fresh.fill('#user-id','alice');await fresh.fill('#password',password);
    await fresh.click('#account-restore summary');
    await fresh.setInputFiles('#account-file',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(encrypted)});
    await fresh.click('#account-submit');await fresh.waitForSelector('#account',{state:'hidden'});
    assert.match(await fresh.inputValue('#expression-f'),/1\.113/);
    await fresh.click('#rn-open');
    assert.equal(await fresh.inputValue('#rn-title'),'Unfinished');
    assert.equal(await fresh.textContent('#rn-list summary'),'Private clock');
    await fresh.close();
    await click('rn-open');assert.equal(await p.textContent('#rn-list summary'),'Guest');await click('rn-close');
    await click('account-open');await p.fill('#user-id','alice');await p.fill('#password','incorrect password');
    await click('account-submit');await p.getByText(/Incorrect user/).waitFor();await click('account-close');
    await login('alice');await click('rn-open');
    assert.equal(await p.inputValue('#rn-title'),'Unfinished');await click('rn-resume');
    assert.equal(await p.inputValue('#dev-track'),'clock');
    await click('rn-open');await click('rn-clear');
    assert.equal(await p.textContent('#rn-list summary'),'Private clock');
    await click('rn-close');await logout();await login('bob',true);
    await click('rn-open');assert.equal(await p.locator('#rn-list summary').count(),0);
    await p.setInputFiles('#rn-file',{name:'book.json',mimeType:'application/json',buffer:Buffer.from(backup)});
    await p.waitForSelector('#rn-list summary');
    await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
    await p.waitForSelector('#rn-dialog',{state:'hidden'});
    assert.equal(await p.inputValue('#dev-data'),'1,1e-16\n2,2e-16');
    for(const id of ['bh','wh','sky','al','st','to','q','gw']){
      await click(id+'-mode');await click(id+(id==='sky'?'-3d':'-space'));
      const before=await p.evaluate(id=>LabReplay.get(id+'-mode').snapshot(),id);
      await click('rn-open');await click('rn-clear');await p.fill('#rn-title',id);await click('rn-save');
      await p.getByText('Entry saved.',{exact:true}).waitFor();
      await click('rn-close');await click(id+'-reset');await click('rn-open');
      await p.locator('#rn-list summary').first().click();await p.getByText('Replay & open',{exact:true}).first().click();
      await p.waitForSelector('#rn-dialog',{state:'hidden'});
      assert.deepEqual(await p.evaluate(id=>LabReplay.get(id+'-mode').snapshot(),id),before);
      console.log('Replayed '+id);
    }
    await p.setViewportSize({width:390,height:844});await click('dev-mode');
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+2));
    assert.deepEqual(errors,[]);
    console.log('Account isolation, credentials, draft recovery, citations, data export and replay passed.');
  }catch(e){console.error(await p.locator('#account-status,#rn-status,#dev-error').allTextContents());throw e;}
  finally{await browser.close();}
})();
