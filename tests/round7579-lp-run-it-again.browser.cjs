// Round 7579: the framing the user did by hand is the valuable part, so finishing a counted drill keeps A, B
// and the ladder and stops the drill instead of clearing the loop. The result line stays beside a "Run it
// again" chip that re-arms the same passage, pass count and ladder in one press.
// Pinned here: after the last pass the player stops on B (paused) and the loop stays, so the result line never
// describes a state the player is not in.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7579-lp-run-it-again.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes})=>{
  await boot();
  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'A.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(500);
  const seek=t=>p.evaluate(n=>{document.querySelector('#lpVideo').currentTime=n;},t);
  await seek(5); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await seek(6); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(300);
  await p.evaluate(()=>document.querySelector('#lpLoopCountRow278 .chip[data-n="2"]').click());
  await p.waitForTimeout(300);
  const st=()=>p.evaluate(()=>({
    msg:document.querySelector('#lpLoopMsg').textContent,
    paused:document.querySelector('#lpVideo').paused,
    t:document.querySelector('#lpVideo').currentTime,
    last:document.querySelector('#lpDrillLast7563').hidden?null:document.querySelector('#lpDrillLast7563').textContent,
    rr:(document.querySelector('#lpRerun7579')?(document.querySelector('#lpRerunRow7579').hidden?null:document.querySelector('#lpRerun7579').textContent):undefined)}));
  const before=await st();
  assert.ok(before.rr===null||before.rr===undefined,'no Run it again before a drill has finished: '+before.rr);

  await seek(5.2); await p.waitForTimeout(200);
  await p.evaluate(()=>{document.querySelector('#lpVideo').play();});
  await p.waitForTimeout(4500);
  const done=await st();
  assert.ok(/Loop active/.test(done.msg),'the loop stays after the last pass: '+done.msg);
  assert.ok(/A 0:05/.test(done.msg)&&/B 0:06/.test(done.msg),'with the same A and B: '+done.msg);
  assert.equal(done.paused,true,'the drill stops the player rather than looping on');
  assert.ok(Math.abs(done.t-6)<0.35,'stopped on B: '+done.t.toFixed(2));
  assert.match(String(done.last),/2 passes/,'the result line says what finished: '+done.last);
  assert.equal(done.rr,'Run it again','and the chip is there to run it again: '+done.rr);

  await p.evaluate(()=>document.querySelector('#lpRerun7579').click());
  await p.waitForTimeout(600);
  const again=await st();
  assert.equal(again.paused,false,'Run it again starts the drill over');
  assert.ok(again.t>=4.9&&again.t<6.4,'from A: '+again.t.toFixed(2));
  assert.match(again.msg,/Pass 1 of 2/,'with the pass count back to the first pass: '+again.msg);
  await p.waitForFunction(()=>document.querySelector('#lpVideo').paused,{timeout:9000});
  await p.waitForTimeout(300);
  const done2=await st();
  assert.match(String(done2.last),/2 passes/,'and it finishes again after the same two passes: '+done2.last);
  assert.equal(done2.rr,'Run it again','with the chip still offered');

  await p.evaluate(()=>document.querySelector('#lpLoopClear').click());
  await p.waitForTimeout(400);
  const cleared=await st();
  assert.equal(cleared.rr,null,'and a cleared loop has nothing to run again: '+cleared.rr);
  console.log('PASS: a finished drill keeps its loop, stops on B, and Run it again re-arms the same drill');
});
