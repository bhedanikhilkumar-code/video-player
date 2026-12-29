const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8609: turning off "Skip failed media links after a countdown" with nothing in flight made the recovery
// card say "Media recovery cancelled. The source will not change." - describing a cancellation that never
// happened, to someone who had only changed a setting. The line then stayed up while the option was turned
// back on, so the card went on describing a cancelled recovery in a state where recovery was waiting again.
// It now only says a recovery was cancelled when there was one to cancel, and turning either option back on
// puts the card back to describing what it is waiting for.
const recovery=()=>p.evaluate(()=>document.getElementById('mediaQueueRecoveryMsg349').textContent.trim());
const setOpt=(id,on)=>p.evaluate(([id,on])=>{const b=document.getElementById(id);if(b&&b.checked!==on){b.checked=on;b.dispatchEvent(new Event('change'));}},[id,on]);
const WAIT='Recovery waits for both options and a failed queued link.';
await setOpt('mediaQueueSkip349',true);
assert.equal(await recovery(),WAIT,'with nothing in flight the card still says what it waits for ('+await recovery()+')');
await setOpt('mediaQueueSkip349',false);
assert.equal(await recovery(),WAIT,'turning the option off cancels nothing, so nothing is cancelled ('+await recovery()+')');
await setOpt('mediaQueueAuto347',true);
assert.equal(await recovery(),WAIT,'and the same when the other option is turned on ('+await recovery()+')');
await setOpt('mediaQueueAuto347',false);
assert.equal(await recovery(),WAIT,'or off ('+await recovery()+')');
await setOpt('mediaQueueAuto347',true); await setOpt('mediaQueueSkip349',true);
await c.route('**/gone.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'<html>no</html>'}));
await c.route('**/good.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4'},body:Buffer.from('not really a video')}));
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(350);};
await add('https://q.test/gone.mp4'); await add('https://q.test/good.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>/Next media link in/.test(document.getElementById('mediaQueueRecoveryMsg349').textContent),null,{timeout:20000});
await setOpt('mediaQueueSkip349',false);
assert.match(await recovery(),/Media recovery cancelled\. The source will not change\./,'a countdown really is cancelled here, and it says so ('+await recovery()+')');
await setOpt('mediaQueueSkip349',true);
assert.equal(await recovery(),WAIT,'turning it back on describes waiting again, not a cancellation that is over ('+await recovery()+')');
console.log('round 8609 ok, console errors:',errors.length);
});
