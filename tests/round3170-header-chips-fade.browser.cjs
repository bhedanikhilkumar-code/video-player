const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p})=>{
await p.setViewportSize({width:320,height:700});await p.waitForTimeout(800);
const on=await p.evaluate(()=>document.querySelector('.head-actions').classList.contains('more-right'));assert.equal(on,true,'fade shown while chips are clipped');
await p.evaluate(()=>{const h=document.querySelector('.head-actions');h.scrollLeft=h.scrollWidth});await p.waitForTimeout(300);
assert.equal(await p.evaluate(()=>document.querySelector('.head-actions').classList.contains('more-right')),false,'fade gone at the end');
await p.setViewportSize({width:1200,height:800});await p.waitForTimeout(500);
assert.equal(await p.evaluate(()=>document.querySelector('.head-actions').classList.contains('more-right')),false,'no fade on wide screens');
console.log('PASS header chips fade only while more chips are hidden to the right');});
