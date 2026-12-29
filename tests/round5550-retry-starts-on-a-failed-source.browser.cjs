const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Retry on a source that is already failing used to cancel itself. The error the user was
// retrying away from is still set on the element while the reload starts, and the panel
// read that as "the retry failed", cleared the pending retry and killed its own 15 second
// timeout. Pressing Retry then looked like nothing had happened at all: no Cancel, Retry
// still enabled, and the same error text straight back. Two ends to check - a reload that
// fails again has to say the reload failed, and a reload that never answers has to run to
// its own end instead of hanging silently.
// Round 8675: this test waited for "not supported|decoded|connection" in the panel, which was how a link failure read
// before 8604/8662 rewrote the link sentences. It now reads the sentence the app actually produces, and it waits for
// that same sentence instead of a word that no longer appears - the old wait simply ran out its 8 seconds and took
// whatever was on screen, which is how a stale regex turns into a flaky test rather than a red one.
await c.route('**/__hang5552.mp4',()=>{});
try{
  const out=await p.evaluate(async()=>{
    const v=document.getElementById('lpVideo');
    const msg=()=>document.getElementById('recoveryMsg346').textContent.trim();
    const cancel=()=>document.getElementById('recoveryCancel346');
    const retryBtn=()=>document.getElementById('recoveryRetry346');
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    async function failed(){const s=Date.now();while(Date.now()-s<8000){if(/could not be played|not supported|decoded|connection/i.test(msg()))break;await wait(100);}return msg();}
    // 1. the reload fails again: the panel says the reload failed instead of going quiet.
    v.src=location.origin+'/__missing5552.mp4'; v.load();
    const first=await failed();
    retryBtn().click();
    await wait(2000);
    const again={msg:msg(),cancelHidden:cancel().hidden,retryDisabled:retryBtn().disabled};
    // 2. the reload never answers: Cancel appears, Retry is disabled, the 15s message lands.
    v.src=location.origin+'/__hang5552.mp4'; v.load();
    await wait(1500);
    const quiet={msg:msg(),cancelHidden:cancel().hidden,retryDisabled:retryBtn().disabled};
    retryBtn().click();
    await wait(1500);
    const during={msg:msg(),cancelHidden:cancel().hidden,retryDisabled:retryBtn().disabled};
    let s=Date.now();
    while(Date.now()-s<18000){if(/did not become ready/i.test(msg()))break;await wait(200);}
    return {first,again,quiet,during,after:msg(),afterCancelHidden:cancel().hidden};
  });
  assert.match(out.first,/This link could not be played\./,'the first failed load says the link could not be played ('+JSON.stringify(out)+')');
  assert.match(out.first,/retry this source/,'and names the retry this test is about to press ('+JSON.stringify(out)+')');
  assert.ok(/reload failed/i.test(out.again.msg),'a retry that fails again says the reload failed ('+JSON.stringify(out)+')');
  assert.notEqual(out.again.msg,out.first,'pressing Retry changes what the panel says ('+JSON.stringify(out)+')');
  assert.equal(out.again.cancelHidden,true,'a retry that already ended offers no Cancel ('+JSON.stringify(out)+')');
  assert.equal(out.again.retryDisabled,false,'a retry that already ended can be pressed again ('+JSON.stringify(out)+')');
  assert.equal(out.quiet.cancelHidden,true,'a source still loading has no retry running yet ('+JSON.stringify(out)+')');
  assert.ok(/reloading/i.test(out.during.msg),'a running retry says it is reloading ('+JSON.stringify(out)+')');
  assert.equal(out.during.cancelHidden,false,'a running retry offers a Cancel ('+JSON.stringify(out)+')');
  assert.equal(out.during.retryDisabled,true,'Retry is disabled while it runs ('+JSON.stringify(out)+')');
  assert.ok(/did not become ready/i.test(out.after),'a retry that never becomes ready says so instead of hanging silently ('+JSON.stringify(out)+')');
  assert.equal(out.afterCancelHidden,true,'the finished retry takes its Cancel away ('+JSON.stringify(out)+')');
  assert.deepEqual(errors,[]);
  console.log('PASS Retry on a failing source runs to its own end: '+JSON.stringify({failedAgain:out.again.msg,running:out.during.msg,after:out.after}));
} finally { await c.unroute('**/__hang5552.mp4'); }
});
