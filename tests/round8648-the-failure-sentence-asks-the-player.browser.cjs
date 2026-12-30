const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8648: the failure sentence asks the player, not the queue. failLine5570 decided between the queued wording
// ("Choose another link or use Media queue recovery") and the direct-link wording ("Check the address or try another
// link") by asking the queue whether it still held the failing link - and the queue asks that question again every
// time the queue changes (5798). So removing the row changed the sentence while nothing about the failure had
// changed for the person, and the player was still holding the very link the queue had just let go of.
// The ruling this pins: the sentence is decided by whether the player still holds the source that failed. It does,
// so the queued wording stands after a removal; only a source the queue never gave the player gets the direct-link
// wording.
// Driven: a queued link that 404s, then its row removed; and a direct link that 404s, which was never queued.
await c.route('**/__dead8648.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'<html>no</html>'}));
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(400);};
const player=()=>p.evaluate(()=>(document.getElementById('lpSessionMsg')||{}).textContent.trim());
const queue=()=>p.evaluate(()=>({msg:(document.getElementById('mediaQueueMsg347')||{}).textContent.trim(),
  rows:[...document.querySelectorAll('#mediaLinkQueueRows347 li')].length}));

// 1. A queued link that cannot play says what the queue can do about it.
await add('https://q.test/__dead8648.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(600);
const failing=await player();
// Round 8678: the pointer to Media queue recovery is printed only when recovery can act (Automatic next and Skip
// failed links both on), and these tests run with the default, where it cannot - so the sentence they see is the same
// one without the pointer. Which wording it uses (add a link / choose a link / check the address) is what they pin.
assert.match(failing,/Add another link/,'a queued link that cannot play is answered with the queue\'s own advice ('+failing+')');

// 2. Remove its row: the player still holds that link, so the sentence must not change.
await p.evaluate(()=>{const b=document.querySelector('#mediaLinkQueueRows347 button[data-media-action="remove"]');if(b)b.click();});
await p.waitForTimeout(900);
const removed=await queue();
assert.equal(removed.rows,0,'the row is gone ('+removed.rows+')');
const after=await player();
assert.equal(after,failing,'the sentence about the failure does not change because a row was removed ('+after+')');
assert.match(after,/Add another link/,'it still answers with the queue\'s advice while the player holds that link ('+after+')');
assert.doesNotMatch(after,/Check the address or try another link/,'and does not turn into advice about an address the person never typed');

// 3. A link the queue never gave the player is answered the other way - the branch still tells the two apart.
await p.fill('#lpLinkIn303','https://direct.test/__dead8648.mp4');
await p.evaluate(()=>document.getElementById('lpLinkGo303').click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(700);
const direct=await player();
assert.match(direct,/Check the address or try another link/,'a direct link that cannot play gets the address advice ('+direct+')');
assert.doesNotMatch(direct,/Add another link/,'and not the queue\'s, which has nothing to do with it');
console.log('round 8648 ok, console errors:',errors.length);
});
