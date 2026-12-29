const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const active=()=>p.evaluate(()=>{const a=document.activeElement;return a?(a.id||a.className||a.tagName):'null';});
  const pillShown=()=>p.waitForFunction(()=>document.querySelector('#sleepPill.show:not([inert])'),null,{timeout:6000});
  const pillGone=()=>p.waitForFunction(()=>!document.querySelector('#sleepPill.show')&&document.getElementById('sleepPill').inert,null,{timeout:6000});
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(()=>localStorage.setItem('vp-mini-size.v1','std'));
  await p.reload();
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.waitForTimeout(500);

  // a keyboard user arms the timer from the dock's own sleep chip
  await p.evaluate(()=>document.getElementById('miniSleepBtn304').focus());
  assert.equal(await active(),'miniSleepBtn304','the sleep chip takes focus');
  await p.keyboard.press('Enter');
  await pillShown();
  await p.waitForTimeout(300);

  // dismiss from the pill's own X: focus goes back to the chip that armed it, not to the page body
  await p.evaluate(()=>document.getElementById('sleepPillOff').focus());
  assert.equal(await active(),'sleepPillOff','the pill\'s X takes focus');
  await p.keyboard.press('Enter');
  await pillGone();
  await p.waitForTimeout(300);
  assert.equal(await active(),'miniSleepBtn304',`after dismissing the pill focus is back on the sleep chip (${await active()})`);

  // the timer running out hands focus back the same way
  await p.keyboard.press('Enter');
  await pillShown();
  await p.waitForTimeout(300);
  await p.evaluate(()=>document.getElementById('sleepPillGo').focus());
  assert.equal(await active(),'sleepPillGo','the countdown takes focus');
  // the timer's own end hides the extend chip, which is what turns the pill off - do that
  // here instead of waiting out a real ten-minute timer
  await p.evaluate(()=>{document.getElementById('sleepExtend').hidden=true;});
  await pillGone();
  await p.waitForTimeout(300);
  assert.equal(await active(),'miniSleepBtn304',`after the timer ends focus is back on the sleep chip (${await active()})`);

  // a pointer user whose focus was somewhere else keeps it
  await p.evaluate(()=>document.getElementById('miniPlay').focus());
  await p.evaluate(()=>document.querySelector("#sleepChips [data-value='10']").click());
  await pillShown();
  await p.waitForTimeout(300);
  await p.evaluate(()=>document.getElementById('sleepPillOff').click());
  await pillGone();
  await p.waitForTimeout(300);
  assert.equal(await active(),'miniPlay',`a dismissal does not move focus that was elsewhere (${await active()})`);
  console.log('PASS dismissing the sleep pill or letting the timer end hands keyboard focus back instead of dropping it to the page');
});
