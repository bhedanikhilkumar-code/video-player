// Round 3364: the preset speed buttons must leave the speed chip row in step.
// Speed to half, 2x, 1.25x and the rest set the rate straight on the video and toasted, so the
// chip row kept showing the old speed as the chosen one and the next file came back at the old rate.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round3364-lp-preset-speed-buttons-sync.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,files,boot,pick,errors})=>{
  await boot();await pick(files);
  const rate=()=>p.evaluate(()=>document.querySelector('#lpVideo').playbackRate);
  const pressed=()=>p.evaluate(()=>[].map.call(document.querySelectorAll('#lpSpeeds .chip'),c=>[c.textContent,c.getAttribute('aria-pressed')]));
  const on=async(t)=>{const rows=await pressed();const row=rows.find(r=>r[0]===t);return row&&row[1];};
  assert.equal(await on('1x'),'true','a fresh file starts at 1x with its chip chosen');
  await p.locator('#lpSpeedHalfBtn').click();await p.waitForTimeout(200);
  assert.equal(await rate(),0.5,'Speed to half sets the rate');
  assert.equal(await on('0.5x'),'true','the 0.5x chip is the chosen one after Speed to half');
  assert.equal(await on('1x'),'false','the 1x chip is no longer chosen');
  await p.locator('#lpSpeed2Btn').click();await p.waitForTimeout(200);
  assert.equal(await rate(),2);
  assert.equal(await on('2x'),'true','the 2x chip is chosen after the 2x button');
  assert.equal(await on('0.5x'),'false','the 0.5x chip gave the choice up');
  await p.locator('#lpSpd125Btn').click();await p.waitForTimeout(200);
  assert.equal(await rate(),1.25);
  assert.equal(await on('1.25x'),'true','the 1.25x chip is chosen after the 1.25x button');
  await p.locator('#lpSpd11Btn').click();await p.waitForTimeout(200);
  assert.equal(await rate(),1.1,'a rate off the ladder still lands on the video');
  assert.deepEqual((await pressed()).filter(r=>r[1]==='true'),[],'no chip claims to be the chosen speed at 1.1x');
  await pick(files);await p.waitForTimeout(400);
  assert.equal(await rate(),1.1,'the next file opens at the speed the last button chose');
  assert.deepEqual(errors,[]);
  console.log('PASS: every preset speed button leaves the chip row in step and the chosen speed survives the next file');
});
