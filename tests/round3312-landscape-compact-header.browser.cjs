const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const m=()=>p.evaluate(()=>{const h=document.querySelector('header.site-head'),n=document.querySelector('.feat-nav'),s=document.querySelector('section'),t=document.querySelector('.brand p'),c=document.querySelector('.head-actions');
 return {head:Math.round(h.getBoundingClientRect().height),nav:Math.round(n.getBoundingClientRect().height),first:Math.round(s.getBoundingClientRect().top),tag:getComputedStyle(t).display,chips:Math.round(c.getBoundingClientRect().height)};});
await p.setViewportSize({width:844,height:390});await p.waitForTimeout(350);
const land=await m();
assert.equal(land.tag,'none','the tagline is hidden on a short landscape screen');
assert.ok(land.head<=100,'the header shrinks to 100px or less on a short landscape screen (was '+land.head+'px)');
assert.ok(land.first<=265,'the first card starts within 265px, so real content is visible (was '+land.first+'px)');
assert.ok(land.chips>=44,'the header chips stay 44px tap targets in landscape ('+land.chips+'px)');
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(300);
const port=await m();
assert.ok(port.head>100,'the portrait header keeps its full size ('+port.head+'px)');
assert.ok(port.first>265,'the portrait layout is unchanged ('+port.first+'px)');
assert.deepEqual(errors,[]);console.log('PASS a short landscape screen gets a compact header, portrait stays as it was');});
