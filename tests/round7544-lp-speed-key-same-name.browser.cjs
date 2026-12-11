// Round 7544: "Remember speed per file" keyed the speed by the file's name alone, so a second video
// that happens to share the name (a "video.mp4" from another folder) opened at the first one's speed
// instead of the speed the player was at. The key carries the size and the last-modified time too.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7544-lp-speed-key-same-name.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,pick,errors,bytes})=>{
  await boot();
  const rate=()=>p.evaluate(()=>document.querySelector('#lpVideo').playbackRate);
  const chips=()=>p.evaluate(()=>[].filter.call(document.querySelectorAll('#lpSpeeds .chip'),c=>c.getAttribute('aria-pressed')==='true').map(c=>c.textContent));
  await pick([{name:'Same.mp4',mimeType:'video/mp4',buffer:bytes}]);
  await p.locator('#lpSpdMemBtn299').click();await p.waitForTimeout(200);
  assert.equal(await p.evaluate(()=>document.querySelector('#lpSpdMemBtn299').getAttribute('aria-pressed')),'true','per-file speed memory is on');
  await p.locator('#lpSpeed15Btn').click();await p.waitForTimeout(250);
  assert.equal(await rate(),1.5,'the first file takes 1.5x');
  await pick([{name:'Other.mp4',mimeType:'video/mp4',buffer:bytes}]);
  await p.locator('#lpSpeed34Btn').click();await p.waitForTimeout(250);
  assert.equal(await rate(),0.75,'the second file takes 0.75x, which is where the player now stands');
  // A different video that happens to be called Same.mp4 has no memory of its own.
  await pick([{name:'Same.mp4',mimeType:'video/mp4',buffer:bytes}]);
  await p.waitForTimeout(900);
  const t=await rate();
  assert.ok(Math.abs(t-0.75)<0.001,'a different file with the same name opens at the speed the player is at (0.75x), not at the other Same.mp4 speed (got '+t+'x)');
  assert.deepEqual(await chips(),['0.75x'],'and the chip row says so');
  assert.deepEqual(errors,[]);
  console.log('PASS: a remembered speed stays with its own file even when another file shares its name');
});
