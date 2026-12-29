const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3425: the sleep pill's "+10 min" and dismiss buttons keep their own padding, so "Bigger tap
// targets" left them 30px and 26px tall - the smallest live controls on the screen while a video plays.
// They hold the app's 44px line in that mode now, and keep their own size with it off.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
// Show the pill the way the app does (the class it toggles), then let its buttons render.
const show=async()=>{await p.evaluate(()=>{const sp=document.getElementById('sleepPill');if(sp){sp.hidden=false;sp.classList.add('show');}});await p.waitForTimeout(500);};
const measure=()=>p.evaluate(()=>{
 const one=id=>{const e=document.getElementById(id);if(!e)return null;const b=e.getBoundingClientRect();return {w:Math.round(b.width),h:Math.round(b.height),txt:(e.textContent||'').trim().slice(0,10)};};
 return {on:document.documentElement.classList.contains('big-tap'),plus:one('sleepPillPlus'),off:one('sleepPillOff')};});
await show();
const off=await measure();
assert.ok(off.plus&&off.off,'the sleep pill buttons are in the page');
assert.ok(off.plus.h>10&&off.off.h>10,'both buttons have real size ('+off.plus.w+'x'+off.plus.h+', '+off.off.w+'x'+off.off.h+')');
assert.ok(off.plus.h<44,'with Bigger tap targets off the +10 min button keeps its own height ('+off.plus.h+'px)');
const tap=await p.$('#a11yTap');
assert.ok(tap,'the Bigger tap targets toggle is in the page');
await tap.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(700);
await show();
const on=await measure();
assert.equal(on.on,true,'Bigger tap targets is on');
assert.ok(on.plus.h>=44,'the +10 min button reaches the 44px line ('+on.plus.w+'x'+on.plus.h+')');
assert.ok(on.plus.w>=44,'the +10 min button is at least 44px wide ('+on.plus.w+')');
assert.ok(on.off.h>=44,'the dismiss button reaches the 44px line ('+on.off.w+'x'+on.off.h+')');
assert.ok(on.off.w>=44,'the dismiss button is at least 44px wide ('+on.off.w+')');
// The two buttons must still fit inside the pill, not spill out of it.
const fits=await p.evaluate(()=>{const pill=document.getElementById('sleepPill').getBoundingClientRect();
 return [...document.querySelectorAll('#sleepPillPlus,#sleepPillOff')].every(e=>{const b=e.getBoundingClientRect();return b.right<=pill.right+1&&b.left>=pill.left-1&&b.bottom<=pill.bottom+1;});});
assert.ok(fits,'both buttons stay inside the pill at the bigger size');
assert.deepEqual(errors,[]);
console.log('PASS The sleep pill buttons reach 44px with Bigger tap targets on ('+on.plus.w+'x'+on.plus.h+' and '+on.off.w+'x'+on.off.h+') and stay inside the pill');
});
