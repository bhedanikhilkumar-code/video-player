const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3449: dismissing a note with its own ✕ removed the note but left focus on that ✕, an invisible
// button, so the next Tab started from a control nobody can see and a screen reader said nothing.
await p.setViewportSize({width:390,height:844});
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(1600);
const act=()=>p.evaluate(()=>{const a=document.activeElement;
 return {id:a?a.id:'',tag:a?a.tagName:'',visible:!!(a&&a.offsetParent!==null),txt:a?(a.textContent||'').trim().slice(0,14):''};});
// keyboard flow: focus the copy chip, Enter raises the note
await p.evaluate(()=>document.getElementById('lpCopyTimeBtn').focus());
await p.keyboard.press('Enter');
await p.waitForTimeout(500);
assert.equal(await p.evaluate(()=>!!document.getElementById('vpToast')&&document.getElementById('vpToast').classList.contains('show')),true,'the note is up');
await p.evaluate(()=>document.getElementById('vpToastClose').focus());
await p.keyboard.press('Enter');
await p.waitForTimeout(600);
const after=await act();
assert.equal(await p.evaluate(()=>document.getElementById('vpToast').classList.contains('show')),false,'Enter on the ✕ closes the note');
assert.notEqual(after.id,'vpToastClose','focus does not stay on the ✕ once the note is gone');
assert.notEqual(after.tag,'BODY','and focus does not fall to the page body');
assert.equal(after.id,'lpCopyTimeBtn','focus goes back to the chip that raised the note ('+after.id+')');
assert.ok(after.visible,'and that chip is on screen ('+after.txt+')');
// Round 3492 changed this on purpose: the note's timer stops while focus is inside it, so it cannot vanish
// from under the button the reader is on. It goes when focus leaves, and focus comes back to the chip.
await p.keyboard.press('Enter');
await p.waitForTimeout(400);
await p.evaluate(()=>document.getElementById('vpToastClose').focus());
await p.waitForTimeout(2600);
assert.equal(await p.evaluate(()=>document.getElementById('vpToast').classList.contains('show')),true,'a note held by focus stays up past its timer');
await p.evaluate(()=>document.getElementById('lpCopyTimeBtn').focus());
await p.waitForTimeout(2600);
const timed=await act();
assert.equal(await p.evaluate(()=>document.getElementById('vpToast').classList.contains('show')),false,'the note goes once focus leaves it');
assert.equal(timed.id,'lpCopyTimeBtn','and focus stays on the chip that raised it ('+timed.id+')');
assert.equal(errors.length,0,'no console errors: '+errors.join(' | '));
console.log('PASS dismissing the note hands focus back to '+timed.id+' instead of leaving it on the hidden ✕');
process.exit(0);});
