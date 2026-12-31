const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3423: the small uppercase card headings inside the help cards keep their own 12px size, so with
// "Larger text" on the body text grows to 18px while "Accessibility", "Settings", "Report a problem" and
// "What's new" stay the smallest words on the page. They follow the setting now.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
try{await open();}catch(e){}
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
const measure=()=>p.evaluate(()=>{
 const hs=[...document.querySelectorAll('#whatsNewH, #a11yH, #settingsH, #rpH')].filter(h=>{const r=h.getBoundingClientRect();return r.width>1&&r.height>1&&!h.closest('[hidden]');});
 const sizes=hs.map(h=>parseFloat(getComputedStyle(h).fontSize));
 const body=parseFloat(getComputedStyle(document.querySelector('.wrap')||document.body).fontSize);
 return {on:document.documentElement.classList.contains('big-text'),n:hs.length,
  min:sizes.length?Math.min(...sizes):0,ids:hs.map(h=>h.id||h.textContent.trim()).slice(0,8),body};});
const off=await measure();
assert.ok(off.n>=4,'the help card headings are in the page ('+off.n+'): '+off.ids.join(', '));
assert.equal(off.min,12,'with Larger text off they keep their own 12px size ('+off.min+'px)');
const big=await p.$('#a11yBig');
assert.ok(big,'the Larger text toggle is in the page');
await big.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(700);
const on=await measure();
assert.equal(on.on,true,'Larger text is on');
assert.ok(on.min>=15,'every help card heading reaches 15px with Larger text on ('+on.min+'px)');
assert.ok(on.body>=18,'the body text really is bigger in this mode ('+on.body+'px), so the headings are no longer the smallest words');
// The heading must not overflow its card at the bigger size.
const fits=await p.evaluate(()=>[...document.querySelectorAll('#whatsNewH, #a11yH, #settingsH, #rpH')].filter(h=>{const r=h.getBoundingClientRect();return r.width>1&&!h.closest('[hidden]');}).every(h=>h.scrollWidth<=h.clientWidth+1));
assert.ok(fits,'no heading overflows its card at the bigger size');
assert.deepEqual(errors,[]);
console.log('PASS All '+on.n+' help card headings follow Larger text to 15px, keep 12px with it off, and stay inside their cards');
});
