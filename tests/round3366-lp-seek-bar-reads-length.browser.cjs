// Round 3366: the seek bar must say where you are and how long the file is before you press play.
// Its aria-valuenow and aria-valuetext were written only on timeupdate, so a file that was opened and
// left paused announced "0" with no length, and after switching files the bar kept the old numbers.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round3366-lp-seek-bar-reads-length.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
const fmt=(n)=>{n=Math.max(0,Math.floor(n));const m=Math.floor(n/60),s=n%60;return m+':'+(s<10?'0':'')+s;};
run(async({p,files,boot,pick,errors})=>{
  await boot();await pick(files);
  const bar=()=>p.evaluate(()=>{const b=document.querySelector('#lpSeekBar');return {now:b.getAttribute('aria-valuenow'),vt:b.getAttribute('aria-valuetext'),fill:document.querySelector('#lpSeekFill').style.width};});
  const dur=()=>p.evaluate(()=>document.querySelector('#lpVideo').duration);
  let d=await dur();
  let b=await bar();
  assert.equal(b.vt,'0:00 / '+fmt(d),'an opened file that has not played yet still reads its length on the seek bar');
  assert.equal(b.now,'0','and reads its position as the start');
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=12;});await p.waitForTimeout(500);
  b=await bar();
  assert.ok(/^0:12 \//.test(b.vt||''),'a paused seek updates the position it reads: '+b.vt);
  await p.locator('#lpNext').click();await p.waitForTimeout(1200);
  d=await dur();b=await bar();
  assert.ok(/^0:0[0-3] \/ /.test(b.vt||'')&&b.vt.endsWith(' / '+fmt(d)),'the next file reads its own length and its own start, not the last file\'s numbers: '+b.vt);
  await p.evaluate(()=>document.querySelector('#lpVideo').play());await p.waitForTimeout(1200);
  b=await bar();
  assert.ok(Number(b.now)>0,'playing moves the position it reads: '+b.now);
  assert.ok(/^0:0[1-9] \//.test(b.vt||''),'and the time it reads moves too: '+b.vt);
  assert.deepEqual(errors,[]);
  console.log('PASS: the seek bar reads its position and the file length from the moment a file opens, and switches with the file');
});
