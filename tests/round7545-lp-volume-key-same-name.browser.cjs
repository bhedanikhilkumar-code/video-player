// Round 7545: "Remember volume per file" keyed the boost by the file's name alone, so a second video
// that happens to share the name opened with the first one's boost instead of the level the player was
// at. The key carries the size and the last-modified time too, like the speed and resume keys.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7545-lp-volume-key-same-name.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,pick,errors,bytes})=>{
  await boot();
  const gain=()=>p.evaluate(()=>Number(document.querySelector('#lpGain').value));
  const setGain=v=>p.evaluate(n=>{var g=document.querySelector('#lpGain');g.value=String(n);g.dispatchEvent(new Event('input',{bubbles:true}));},v);
  await pick([{name:'Same.mp4',mimeType:'video/mp4',buffer:bytes}]);
  await p.locator('#lpVolMemBtn301').click();await p.waitForTimeout(200);
  assert.equal(await p.evaluate(()=>document.querySelector('#lpVolMemBtn301').getAttribute('aria-pressed')),'true','per-file volume memory is on');
  await setGain(200);await p.waitForTimeout(250);
  assert.equal(await gain(),200,'the first file takes a 200% boost');
  await pick([{name:'Other.mp4',mimeType:'video/mp4',buffer:bytes}]);
  await setGain(120);await p.waitForTimeout(250);
  assert.equal(await gain(),120,'the second file takes 120%, which is where the player now stands');
  // A different video that happens to be called Same.mp4 has no boost of its own.
  await pick([{name:'Same.mp4',mimeType:'video/mp4',buffer:bytes}]);
  await p.waitForTimeout(900);
  assert.equal(await gain(),120,'a different file with the same name opens at the player\'s 120%, not the other Same.mp4 boost');
  assert.deepEqual(errors,[]);
  console.log('PASS: a remembered boost stays with its own file even when another file shares its name');
});
