// Round 6054 fix (w2): Simple mode promises "only the link box, the player with everyday controls,
// and Help", but the Study workspace card and its nav chip were added after the hide list and stayed
// on the page - a reader who turned Simple mode on to get a short page still got a full study card.
// The switch and dwell cards stay on purpose: they are how a reader who cannot use a mouse plays.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const vis=async(sel)=>p.evaluate(s=>{const el=document.querySelector(s);if(!el)return 'missing';return el.getClientRects().length>0;},sel);
assert.equal(await vis('#study261'),true,'the study card is on the page to begin with');
await p.evaluate(()=>{const c=document.getElementById('simpleModeChk');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));});
await p.waitForTimeout(700);
assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('simple-mode')),true,'simple mode is on');
assert.equal(await vis('#study261'),false,'the study card is hidden with the other advanced cards');
assert.equal(await vis('#navStudy261'),false,'and so is its nav chip');
assert.equal(await vis('#switchCard431'),true,'the switch controls stay - they are how a reader without a mouse plays');
assert.equal(await vis('#dwellCard432'),true,'and so do the dwell controls');
await p.evaluate(()=>{const c=document.getElementById('simpleModeChk');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));});
await p.waitForTimeout(700);
assert.equal(await vis('#study261'),true,'turning simple mode off brings the study card back');
assert.deepEqual(errors,[]);console.log('PASS simple mode hides the study card and its nav chip, and keeps the switch and dwell controls');});
