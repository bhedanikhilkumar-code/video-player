// Round 7542: a speed restored from "Remember speed per file" has to become the player's speed,
// not only the video's. The restore set vid.playbackRate straight, so the saved rate stayed at the
// speed of the file before it and the next file with no memory of its own opened at that older
// speed while the chip row said the restored one.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7542-lp-restored-speed-becomes-player-speed.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,files,boot,pick,errors,bytes})=>{
  await boot();await pick(files);
  const rate=()=>p.evaluate(()=>document.querySelector('#lpVideo').playbackRate);
  const name=()=>p.evaluate(()=>document.querySelector('#lpVideo').dataset.fileName276||'');
  const chips=()=>p.evaluate(()=>[].filter.call(document.querySelectorAll('#lpSpeeds .chip'),c=>c.getAttribute('aria-pressed')==='true').map(c=>c.textContent));
  const savedRate=()=>p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('vp-lp.v1')||'{}').rate;}catch(e){return null;}});
  await p.locator('#lpSpdMemBtn299').click();await p.waitForTimeout(200);
  assert.equal(await p.evaluate(()=>document.querySelector('#lpSpdMemBtn299').getAttribute('aria-pressed')),'true','per-file speed memory is on');
  await p.locator('#lpSpeed15Btn').click();await p.waitForTimeout(250);
  assert.equal(await rate(),1.5,'the first file plays at 1.5x');
  await p.locator('#lpNext').click();await p.waitForTimeout(1000);
  assert.equal(await name(),'Middle.mp4');
  await p.locator('#lpSpeed34Btn').click();await p.waitForTimeout(250);
  assert.equal(await rate(),0.75,'the second file plays at 0.75x');
  await p.locator('#lpPrev').click();await p.waitForTimeout(1400);
  assert.equal(await name(),'Opening.mp4','back on the first file');
  assert.equal(await rate(),1.5,'the first file comes back at its own 1.5x');
  assert.equal(await savedRate(),1.5,'the remembered speed is now the players speed too');
  // A file the player has never seen has no memory of its own, so it has to open at the speed the
  // player is showing - the restored 1.5x, not the 0.75x the file before it left behind.
  await pick([{name:'Fresh.mp4',mimeType:'video/mp4',buffer:bytes}]);
  await p.waitForTimeout(800);
  assert.equal(await name(),'Fresh.mp4','a brand new file is open');
  assert.equal(await rate(),1.5,'a new file with no remembered speed opens at the restored 1.5x');
  assert.deepEqual(await chips(),['1.5x'],'and the chip row says so');
  assert.deepEqual(errors,[]);
  console.log('PASS: a restored per-file speed becomes the players speed, so a new file opens at it');
});
