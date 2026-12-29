const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A link that sent nothing gets the ten second warning in the player's status line. Pressing
// Retry then left that line telling the user to retry while the card was already retrying, and
// the warning fired again ten seconds into the retry over the card's own line.
const WARN='This link has not sent any media yet. The host may be slow or blocking it. Check the address, then retry this source.';
const LOADING='Reloading this source...';
const CANCELLED='Retry cancelled. The source stays paused.';
await c.route('**/__stall5571.mp4',()=>{});
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__stall5571.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(k=>document.getElementById('lpSessionMsg').textContent.indexOf(k)>=0,WARN,{timeout:14000});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(1200);
assert.equal(await msg(),await T(LOADING),'the retry takes the status line instead of leaving the retry advice ('+JSON.stringify(await msg())+')');
await p.waitForTimeout(11000);
assert.equal(await msg(),await T(LOADING),'the warning stays quiet while the retry runs ('+JSON.stringify(await msg())+')');
assert.equal(await p.evaluate(()=>document.getElementById('recoveryCancel346').hidden),false,'the retry is still running');
await p.evaluate(()=>document.getElementById('recoveryCancel346').click());
await p.waitForTimeout(600);
assert.equal(await msg(),await T(CANCELLED),'cancelling says the retry was cancelled instead of leaving "reloading" ('+JSON.stringify(await msg())+')');
assert.deepEqual(errors,[]);
console.log('PASS the retry owns the status line for its whole run and hands it back on cancel');
});
