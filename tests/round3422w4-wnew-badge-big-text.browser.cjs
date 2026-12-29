const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3422: the "New" badges in the What's new list carry their own 10px size, so "Larger text" left
// them the smallest words on the screen. They follow the setting now and keep their own size with it off.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
try{await open();}catch(e){}
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
const measure=()=>p.evaluate(()=>{
 const badges=[...document.querySelectorAll('.wnew-badge')].filter(b=>{const r=b.getBoundingClientRect();return r.width>1&&r.height>1&&!b.closest('[hidden]');});
 const sizes=badges.map(b=>parseFloat(getComputedStyle(b).fontSize));
 return {on:document.documentElement.classList.contains('big-text'),n:badges.length,
  min:sizes.length?Math.min(...sizes):0,small:badges.filter(b=>parseFloat(getComputedStyle(b).fontSize)<13).length};});
const off=await measure();
assert.ok(off.n>=8,'the What\'s new badges are in the page ('+off.n+')');
assert.equal(off.min,10,'with Larger text off they keep their own 10px size ('+off.min+'px)');
const big=await p.$('#a11yBig');
assert.ok(big,'the Larger text toggle is in the page');
await big.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(700);
const on=await measure();
assert.equal(on.on,true,'Larger text is on');
assert.equal(on.small,0,'every What\'s new badge reaches 13px with Larger text on ('+on.small+' left at 10px)');
assert.ok(on.min>=13,'the smallest badge is at least 13px ('+on.min+'px)');
// The bigger badge must not break its row: it stays inside the list item.
const fits=await p.evaluate(()=>[...document.querySelectorAll('.wnew-badge')].filter(b=>{const r=b.getBoundingClientRect();return r.width>1&&!b.closest('[hidden]');}).every(b=>{const li=b.parentElement;return b.getBoundingClientRect().right<=li.getBoundingClientRect().right+1;}));
assert.ok(fits,'the bigger badge stays inside its row');
assert.deepEqual(errors,[]);
console.log('PASS All '+on.n+' What\'s new badges follow Larger text to 13px, keep 10px with it off, and stay inside their rows');
});
