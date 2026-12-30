const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p})=>{
// Round 3170 drew a fade at the right edge of the header chips while more of them were hidden to the right.
// Round 8384 removed the sideways rail that hid them: the row wraps now, so below 699px every chip is on screen and
// there is nothing to fade towards. The property kept here is the one that matters to a person - no chip out of reach,
// and no fade painted over a row that fits.
const state=()=>p.evaluate(()=>{const h=document.querySelector('.head-actions');
 return {cls:h.className,sw:h.scrollWidth,cw:h.clientWidth,mask:getComputedStyle(h).maskImage||'none'};});
await p.setViewportSize({width:320,height:700});await p.waitForTimeout(800);
let s=await state();
assert.ok(s.sw<=s.cw+2,'the row wraps instead of hiding chips at 320px ('+s.sw+' content in a '+s.cw+' box)');
assert.doesNotMatch(s.cls,/more-right/,'no fade, because nothing is hidden to the right at 320px');
assert.equal(s.mask,'none','nothing is painted over the row at 320px');
await p.setViewportSize({width:1200,height:800});await p.waitForTimeout(500);
s=await state();
assert.doesNotMatch(s.cls,/more-right/,'no fade on wide screens');
console.log('PASS the header chips need no fade: the row wraps, so nothing is hidden to the right');});
