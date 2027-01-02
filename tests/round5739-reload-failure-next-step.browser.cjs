const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5739: a failed reload of a picked file ended at "still not playable" with no next step, though the usual
// case - a copy that had not finished writing - was fixed by choosing the file again. Round 8673 measured that a
// picked File is a snapshot, so a file cannot be retried at all any more, and round 8674 deleted that file sentence
// with its sibling. What survives is the link half, which was always the other end of this round: a link whose reload
// fails says so on the card and on the player line with the same sentence, and does not send the person to check an
// address that played a moment earlier.
await c.route('**/__fail5739.mp4',r=>r.fulfill({status:500,body:''}));
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent.trim());
const line=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent.trim());
const LINK='The reload failed. This source is still not playable.';
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__fail5739.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
assert.equal(await p.evaluate(()=>document.getElementById('recoveryRetry346').hidden),false,'a link keeps its Retry');
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/reload failed/i.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:15000});
await p.waitForTimeout(400);
assert.equal(await card(),await p.evaluate(k=>T(k),LINK),'the card says the reload failed, got: '+await card());
assert.equal(await line(),await p.evaluate(k=>T(k),LINK),'and the player line agrees');
assert.doesNotMatch(await line(),/check the address/i,'neither sends the person to an address that just played');
assert.deepEqual(errors,[]);
console.log('PASS a failed reload of a link says so on both surfaces');
});
