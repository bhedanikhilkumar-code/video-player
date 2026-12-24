const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8650: the card asks the player too. 8648 fixed the session line's failure sentence, which asked the queue
// whether it still held the failing link; the recovery card carries its own copy of that choice (55085) and asked the
// queue the same way, so removing the row left the two surfaces disagreeing about one event: the line kept the queue's
// advice while the card told the person to check an address they never typed.
// Driven: a queued link that 404s, its row removed; and a direct link that 404s as the control.
await c.route('**/__dead8650.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'<html>no</html>'}));
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(400);};
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  return {session:t('lpSessionMsg'),card:t('recoveryMsg346'),rows:document.querySelectorAll('#mediaLinkQueueRows347 li').length};
});
// 1. A queued link that cannot play: line and card both answer with the queue's advice.
await add('https://q.test/__dead8650.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(800);
const failing=await st();
// Round 8678: the pointer to Media queue recovery is printed only when recovery can act (Automatic next and Skip
// failed links both on), and these tests run with the default, where it cannot - so the sentence they see is the same
// one without the pointer. Which wording it uses (add a link / choose a link / check the address) is what they pin.
assert.match(failing.session,/Add another link/,'the line answers with the queue\'s advice ('+failing.session+')');
assert.match(failing.card,/Add another link/,'and so does the card ('+failing.card+')');
// 2. Remove the row: the player still holds that link, so neither surface may change its answer.
await p.evaluate(()=>{const b=document.querySelector('#mediaLinkQueueRows347 button[data-media-action="remove"]');if(b)b.click();});
await p.waitForTimeout(1200);
const removed=await st();
assert.equal(removed.rows,0,'the row is gone ('+removed.rows+')');
assert.equal(removed.session,failing.session,'the line about the failure does not change because a row was removed ('+removed.session+')');
assert.equal(removed.card,failing.card,'and the card says the same thing it said before the removal ('+removed.card+')');
assert.doesNotMatch(removed.card,/Check the address/,'the card does not send the person to an address they never typed');
// 3. A link the queue never gave the player is answered the other way on both surfaces.
await p.fill('#lpLinkIn303','https://direct.test/__dead8650.mp4');
await p.evaluate(()=>document.getElementById('lpLinkGo303').click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(900);
const direct=await st();
assert.match(direct.card,/Check the address/,'a direct link that cannot play gets the address advice on the card ('+direct.card+')');
assert.doesNotMatch(direct.card,/Add another link/,'and not the queue\'s');
console.log('round 8650 ok, console errors:',errors.length);
});
