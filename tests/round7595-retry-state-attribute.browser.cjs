// Round 7595: the recovery card's countdown is not the only thing that can end a retry, so the retry state
// is published on the player instead of being readable only from the card: "pending" while a retry is owned,
// "none" otherwise, always present, written only where the retry itself starts and ends.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7595-retry-state-attribute.browser.cjs
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
  const state=()=>p.evaluate(()=>document.getElementById('lpVideo').dataset.retrystate);
  await c.route('**/__stall7595.mp4',()=>{});
  assert.equal(await state(),'none','nothing is retrying on a fresh page: '+await state());
  await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__stall7595.mp4';document.getElementById('lpLinkGo303').click();});
  await p.waitForTimeout(2500);
  assert.equal(await state(),'none','a source that has not been retried yet is not retrying: '+await state());
  await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
  await p.waitForTimeout(400);
  assert.equal(await state(),'pending','the card owning a retry says so: '+await state());
  await p.evaluate(()=>document.getElementById('recoveryCancel346').click());
  await p.waitForTimeout(400);
  assert.equal(await state(),'none','and cancelling it takes the state back: '+await state());
  await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
  await p.waitForTimeout(300);
  assert.equal(await state(),'pending','a second retry says pending again: '+await state());
  await p.waitForFunction(()=>document.getElementById('lpVideo').dataset.retrystate==='none',null,{timeout:25000});
  assert.equal(await state(),'none','and a retry that gives up clears it: '+await state());
  assert.deepEqual(errors,[]);
  console.log('PASS: the player carries the retry state as a data attribute through start, cancel and give-up');
});
