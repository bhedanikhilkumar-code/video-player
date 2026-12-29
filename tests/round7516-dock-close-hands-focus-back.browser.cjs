const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp=await c.newCDPSession(p);
  const active=()=>p.evaluate(()=>{const a=document.activeElement;return a?(a.id||a.className||a.tagName):'null';});
  const openDock=async()=>{
    await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
    await p.waitForFunction(()=>playerDock.classList.contains('is-mini'),null,{timeout:6000});
    await p.waitForTimeout(400);
  };
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(()=>localStorage.setItem('vp-mini-size.v1','std'));
  await p.reload();
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.waitForTimeout(500);

  // keyboard: closing the dock hands focus to the player instead of dropping it to the page body
  await p.evaluate(()=>document.getElementById('miniClose').focus());
  assert.equal(await active(),'miniClose','the dock\'s X takes focus');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(600);
  const afterClose=await active();
  assert.notEqual(afterClose,'BODY',`closing the dock with the keyboard does not drop focus to the page body (got ${afterClose})`);
  assert.ok(['playBtn','playerSlot'].includes(afterClose),`focus lands on the player (got ${afterClose})`);
  assert.ok(await p.evaluate(()=>{const a=document.activeElement;return !!(a&&a.isConnected);}),'the focused element is really in the page');

  // keyboard: back to player does the same
  await openDock();
  await p.evaluate(()=>document.getElementById('miniBack').focus());
  assert.equal(await active(),'miniBack','the dock\'s back button takes focus');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(700);
  const afterBack=await active();
  assert.notEqual(afterBack,'BODY',`back to player does not drop focus to the page body (got ${afterBack})`);
  assert.ok(['playBtn','playerSlot'].includes(afterBack),`focus lands on the player (got ${afterBack})`);

  // a pointer press does not move focus anywhere
  await openDock();
  const box=await p.locator('#miniClose').boundingBox();
  await cdp.send('Input.dispatchMouseEvent',{type:'mousePressed',x:box.x+box.width/2,y:box.y+box.height/2,button:'left',clickCount:1});
  await cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:box.x+box.width/2,y:box.y+box.height/2,button:'left',clickCount:1});
  await p.waitForTimeout(600);
  assert.equal(await active(),'BODY',`a pointer press leaves focus alone (got ${await active()})`);
  console.log('PASS closing the mini player with the keyboard hands focus to the player, and a pointer press does not move it');
});
