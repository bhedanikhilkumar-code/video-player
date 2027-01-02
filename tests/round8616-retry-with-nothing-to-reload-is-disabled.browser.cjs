const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8616: the Retry control is offered whenever a source has failed, so the state worth checking is the one
// where the source no longer exists - a picked file whose card was closed with "Close files", which clears the
// input, drops the source and revokes its blob URL. Pinned because the app answers honestly there rather than
// leaving an enabled control that reloads nothing: the card falls back to "Choose a file or open a direct link
// first." and the Retry is disabled. The pair matters - the control must be live in the state where a reload
// means something, and dead in the state where it does not.
const read=()=>p.evaluate(()=>{const rt=document.getElementById('recoveryRetry346');
 return {disabled:rt?rt.disabled:null, msg:document.getElementById('recoveryMsg346').textContent.trim(),
  line:document.getElementById('lpSessionMsg').textContent.trim(),
  src:(document.getElementById('lpVideo').getAttribute('src')||''),
  err:document.getElementById('lpVideo').error?document.getElementById('lpVideo').error.code:null};});
await p.setInputFiles('#lpFile',fx.broken('broken.mp4'));
await p.waitForTimeout(2200);
const failed=await read();
assert.equal(failed.disabled,false,'with a failed source in the player, Retry is offered');
assert.match(failed.msg,/not a video or audio file/,'and the card says what is wrong with it ('+failed.msg+')');
assert.ok(failed.src,'the player really holds a source ('+failed.src.slice(0,12)+')');
await p.evaluate(()=>document.getElementById('lpClose').click());
await p.waitForTimeout(800);
const closed=await read();
assert.equal(closed.src,'','Close files drops the source the retry would have reloaded');
assert.equal(closed.disabled,true,'so Retry is disabled rather than offered and dead');
assert.match(closed.msg,/Choose a file or open a direct link first/,'and the card says what to do instead ('+closed.msg+')');
assert.match(closed.line,/Files closed/,'the player line says the files were closed ('+closed.line+')');
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(1200);
const after=await read();
assert.equal(after.src,'','nothing was reloaded');
assert.equal(after.msg,closed.msg,'and nothing changed on the card ('+after.msg+')');
assert.equal(errors.length,0,'no console error came out of the disabled control ('+errors.join(' | ')+')');
console.log('round 8616 ok');
});
