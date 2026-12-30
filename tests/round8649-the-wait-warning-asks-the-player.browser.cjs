const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8649: the wait warning asks the player too. 8648 fixed the failure sentence, which asked the queue whether it
// still held the failing link; the ten second "has not sent any media yet" warning asks the queue the same way - and
// it asks ten seconds after the source was armed, by which time a row can be gone. So a queued link that is still
// held by the player would be warned about "the address", an address the person never typed, while the queue box they
// removed the row from is not the thing that can help them.
// Driven: a queued link that never answers, its row removed before the warning fires; and a direct link that never
// answers, which was never in the queue.
const hang = r => new Promise(() => {});   // the host accepts and sends nothing: no bytes, no error
await c.route('**/__hang8649.mp4', hang);
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(400);};
const line=()=>p.evaluate(()=>(document.getElementById('lpSessionMsg')||{}).textContent.trim());

// 1. A queued link that never answers: remove its row while the player still holds it, then let the warning fire.
await add('https://q.test/__hang8649.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(1200);
await p.evaluate(()=>{const b=document.querySelector('#mediaLinkQueueRows347 button[data-media-action="remove"]');if(b)b.click();});
await p.waitForTimeout(300);
const rowsLeft=await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li').length);
assert.equal(rowsLeft,0,'the row is gone before the warning fires ('+rowsLeft+')');
await p.waitForFunction(()=>/has not sent any media yet/.test((document.getElementById('lpSessionMsg')||{}).textContent||''),null,{timeout:20000});
const queued=await line();
assert.match(queued,/This queued link has not sent any media yet/,'the warning still answers with the queue\'s words, because the player still holds that queued link ('+queued+')');
assert.doesNotMatch(queued,/Check the address/,'and does not send the person to an address they never typed');

// 2. A link the queue never gave the player gets the direct wording - the branch still tells them apart.
await p.fill('#lpLinkIn303','https://direct.test/__hang8649.mp4');
await p.evaluate(()=>document.getElementById('lpLinkGo303').click());
await p.waitForFunction(()=>/has not sent any media yet/.test((document.getElementById('lpSessionMsg')||{}).textContent||''),null,{timeout:20000});
const direct=await line();
assert.match(direct,/This link has not sent any media yet/,'a direct link that sends nothing gets the direct warning ('+direct+')');
assert.doesNotMatch(direct,/queued link/,'and is not described as queued ('+direct+')');
console.log('round 8649 ok, console errors:',errors.length);
});
