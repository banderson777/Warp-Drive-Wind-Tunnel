'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
  const {stores}=await import('./test-store.mjs'),env=stores();
  const {default:worker}=await import('../dist/server/index.js');
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  let page;const errors=[],cable=!!process.env.TEST_CABLE,bench=!!process.env.TEST_HIL,radio=!!process.env.TEST_AFS;
  const click=id=>page.click('#'+id);
  const button=name=>page.getByRole('button',{name,exact:true}).first().click();
  const fill=(id,text)=>page.fill('#'+id,text);
  const wait=text=>page.getByText(text,{exact:true}).first().waitFor();
  const pass='research sample 34';
  async function visit(user){
    page=await browser.newPage({reducedMotion:'reduce'});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>{console.log(e);errors.push(e);});
    await page.route('https://research.invalid/**',async route=>{
      const req=route.request(),headers=req.headers();
      if(user)Object.assign(headers,{'oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@example.invalid'});
      const result=await worker.fetch(new Request(req.url(),{method:req.method(),body:req.postDataBuffer(),headers}),env);
      await route.fulfill({status:result.status,headers:Object.fromEntries(result.headers),body:Buffer.from(await result.arrayBuffer())});
    });
    await page.goto('https://research.invalid/#development');
    await click('account-open');
  }
  async function register(user){
    await visit(user);
    await fill('cloud-id',user);await fill('cloud-password',pass);await fill('cloud-confirm',pass);
    await click('cloud-submit');await wait('I saved it');
    const code=await page.textContent('#recovery-code');
    await button('I saved it');return code;
  }
  async function entry(name){
    await click('rn-open');await fill('rn-title',name);await click('rn-save');await wait('Entry saved.');await click('rn-close');
  }
  try{
    await visit(null);await button('Continue as guest');await entry('Guest');
    assert.equal(env.objects.size,0);
    const code=await register('alice');
    if(cable){
     await click('tx-mode');await page.selectOption('#tx-source','0');await click('tx-motion');await page.waitForSelector('#tx-channels table');
     await click('hc-demo');await page.selectOption('#hc-role','receiver');
     await click('msn-use');await page.waitForSelector('#msn-output');
     await click('msn-grail');await page.waitForSelector('#msn-comparisons section');
     await page.selectOption('#msn-role','receiver');
     await page.click('#msn-import summary');
     await page.setInputFiles('#msn-file',{name:'enu.csv',mimeType:'text/csv',buffer:Buffer.from('elapsed_s,east_m,north_m,up_m,time_error_ns\n0,3,4,0,-6\n1,0,0,0,0')});
     await page.waitForSelector('#msn-drop');await click('msn-run');
     await page.waitForSelector('#msn-comparisons section:nth-child(2)');
    }else if(bench){
     await click('hil-mode');await click('hil-quick');await page.waitForSelector('#hil-results');
    }else if(radio){
     await click('rf-mode');await page.selectOption('#rf-example','clock');await page.waitForSelector('#rf-results');
    }else{await click('lun-mode');await page.selectOption('#lun-scenario','interop');}
    await click(cable?'tx-share':bench?'hil-share':radio?'rf-share':'lun-share');await page.waitForSelector('#share-to');await click('cloud-close');
    await entry('First finding');
    await entry('Second finding');
    assert.ok(!JSON.stringify([...env.objects.values()]).includes('finding'));
    await click('account-open');page.once('dialog',d=>d.accept());await button('Restore');
    await click('rn-open');assert.equal(await page.locator('#rn-list summary').count(),1);await click('rn-close');
    await register('bob');const bob=page;
    await visit('alice');
    await fill('cloud-password','an incorrect password');await click('cloud-submit');await wait('Incorrect notebook password.');
    await button('Forgot password?');await fill('cloud-recovery',code);await fill('cloud-password',pass+'2');await fill('cloud-confirm',pass+'2');
    await click('cloud-submit');await wait('I saved it');
    assert.notEqual(await page.textContent('#recovery-code'),code);await button('I saved it');
    await click('rn-open');await page.click('#rn-list summary');await button('Share');await fill('share-to','bob');
    await click('send-share');await wait('Shared with bob');
    page=bob;await click('account-open');await button('Review');
    await page.waitForSelector(cable?'#cloud-content p:has-text("AFS cable")':bench?'#cloud-content p:has-text("AFS SDR")':radio?'#cloud-content p:has-text("AFS · Preview")':'#cloud-content p:has-text("Interoperability testing")');
    await button('Copy to notebook');await page.waitForSelector('#rn-list summary');
    assert.equal(await page.textContent('#rn-list summary'),'First finding');
    await page.click('#rn-list summary');await button('Replay & open');
    if(cable){
     await page.waitForSelector('#tx-channels table');assert.equal(await page.isChecked('#tx-motion'),false);
     assert.equal(await page.inputValue('#tx-source'),'0');assert.equal(await page.inputValue('#tx-loss'),'');
     await page.waitForSelector('#msn-output');assert.equal(await page.inputValue('#msn-role'),'receiver');
     assert.ok(await page.evaluate(()=>CableView.snapshot().mission.samples[0][2]===5));
     await page.waitForSelector('#msn-comparisons section:nth-child(2)');
     assert.match(await page.innerText('#msn-comparisons'),/GRAIL impact/);
     await page.waitForSelector('#hc-chart');assert.equal(await page.inputValue('#hc-role'),'receiver');
     assert.equal(await page.locator('#hc-grid tr').count(),5);assert.match(await page.innerText('#hc-grid'),/Cesium/);
    }else if(bench){
     await page.waitForSelector('#hil-results');assert.match(await page.textContent('#hil-status'),/Software loopback/);
     assert.equal(await page.inputValue('#hil-key'),'');
    }else if(radio){
     await page.waitForSelector('#rf-results');assert.equal(await page.isChecked('#rf-gravity'),false);
     assert.match(await page.textContent('#rf-budget'),/Paired reception/);
    }else{await page.waitForSelector('#lun-lab');assert.equal(await page.inputValue('#lun-scenario'),'interop');}
    await visit('alice');await button('Forgot password?');await fill('cloud-recovery',code);
    await fill('cloud-password',pass);await fill('cloud-confirm',pass);await click('cloud-submit');await wait('Invalid recovery code.');
    await button('Back to unlock');await fill('cloud-password',pass+'2');await click('cloud-submit');
    await page.waitForSelector('#cloud-panel',{state:'hidden'});
    await click('account-open');await button('Revoke');await page.waitForSelector('#cloud-content button:has-text("Revoke")',{state:'hidden'});
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.locator('#cloud-panel').evaluate(n=>n.scrollWidth<=n.clientWidth+2));
    assert.deepEqual(errors,[]);
    console.log('Built Worker guest, account, cross-device, recovery, backup restore and sharing flows passed.');
  }catch(error){console.error(await page.locator('#cloud-message,#rn-status').allTextContents());throw error;}
  finally{await browser.close();}
})();
