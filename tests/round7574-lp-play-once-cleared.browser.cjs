// Round 7574: Play once is armed for one loop. Clearing that loop left it armed, so the next loop the user
// set played a single pass and stopped as if they had pressed Play once for it. Dropping the loop now drops
// the armed pass with it, and the undo that brings the loop back does not bring the armed pass back.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7574-lp-play-once-cleared.browser.cjs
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
  await seek(7); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(300);
  const once=()=>p.evaluate(()=>document.querySelector('#lpPlayOnce7567').getAttribute('aria-pressed'));
  await p.evaluate(()=>document.querySelector('#lpPlayOnce7567').click());
  await p.waitForTimeout(300);
  assert.equal(await once(),'true','Play once is armed for the loop');
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());
  await p.waitForTimeout(200);

  await p.evaluate(()=>document.querySelector('#lpLoopClear').click());
  await p.waitForTimeout(400);
  assert.equal(await once(),'false','clearing the loop drops the armed pass with it: '+await once());

  const undo=await p.$('#vpToast .vp-undo');
  assert.ok(undo,'the clear offers its undo');
  await undo.click();
  await p.waitForTimeout(500);
  const back=await p.evaluate(()=>({once:document.querySelector('#lpPlayOnce7567').getAttribute('aria-pressed'),
    msg:document.querySelector('#lpLoopMsg').textContent}));
  assert.match(back.msg,/Loop active/,'the undo brings the loop back');
  assert.equal(back.once,'false','but not the armed pass: '+back.once);

  // the restored loop plays on through B instead of stopping after one pass
  await seek(6); await p.waitForTimeout(250);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.play();});
  await p.waitForTimeout(2600);
  const live=await p.evaluate(()=>({paused:document.querySelector('#lpVideo').paused,t:document.querySelector('#lpVideo').currentTime}));
  assert.equal(live.paused,false,'and the loop keeps playing instead of stopping at B: paused='+live.paused+' t='+live.t.toFixed(2));
  console.log('PASS: Play once is dropped when its loop is cleared, and the restored loop plays on past B');
});
