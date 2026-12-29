const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3424: the activity calendar's colour key ("Less" / "More" with the four heat swatches) is set at
// 11px in the card's own style block, so "Larger text" left it at 11px while the hints beside it grew to
// 16px. The key that explains the heat colours was the smallest text on the screen, in the one mode made
// for people who find small text hard to read.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
try{await open();}catch(e){}
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}},sel);
await reveal('#acMore');
await p.waitForTimeout(300);
const measure=()=>p.evaluate(()=>{
 const leg=document.querySelector('#actCalCard .ac-legend');
 if(!leg)return null;
 const more=document.getElementById('acMore');
 const sw=leg.querySelector('.ac-d');
 const hint=document.getElementById('acSum');
 return {on:document.documentElement.classList.contains('big-text'),
  legend:parseFloat(getComputedStyle(leg).fontSize),more:parseFloat(getComputedStyle(more).fontSize),
  swatch:sw?Math.round(sw.getBoundingClientRect().width):0,
  hint:hint?parseFloat(getComputedStyle(hint).fontSize):0,
  fits:leg.scrollWidth<=leg.clientWidth+1};});
const off=await measure();
assert.ok(off,'the activity calendar legend is in the page');
assert.equal(off.legend,11,'with Larger text off it keeps its own 11px size ('+off.legend+'px)');
const big=await p.$('#a11yBig');
assert.ok(big,'the Larger text toggle is in the page');
await big.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(700);
const on=await measure();
assert.equal(on.on,true,'Larger text is on');
assert.ok(on.hint>=16,'the hints beside it really do grow in this mode ('+on.hint+'px), so the legend was the smallest text');
assert.ok(on.legend>=15,'the legend follows the setting ('+on.legend+'px)');
assert.ok(on.more>=15,'the "More" word follows too ('+on.more+'px)');
assert.ok(on.swatch>=18,'the heat swatches grow with their words ('+on.swatch+'px)');
assert.ok(on.fits,'the legend still fits its card at the bigger size');
assert.deepEqual(errors,[]);
console.log('PASS The activity calendar legend follows Larger text to '+on.legend+'px with '+on.swatch+'px swatches, and keeps 11px with it off');
});
