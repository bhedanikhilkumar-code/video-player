const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3430: the keyboard shortcut list names each action at a fixed 14px, so with "Larger text" on the
// names stayed at 14px while the page grew to 18px - in the one place where a person checks what a key
// does. They follow the mode now and keep their own size with it off.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
try{await open();}catch(e){}
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
await p.waitForTimeout(500);
const measure=()=>p.evaluate(()=>{
 const names=[...document.querySelectorAll('.km-grid .km-name')].filter(n=>{const b=n.getBoundingClientRect();return b.width>1&&b.height>1&&!n.closest('[hidden]');});
 const sizes=names.map(n=>parseFloat(getComputedStyle(n).fontSize));
 return {on:document.documentElement.classList.contains('big-text'),n:names.length,
  min:sizes.length?Math.min(...sizes):0,max:sizes.length?Math.max(...sizes):0,
  sample:names.slice(0,3).map(n=>n.textContent.trim().slice(0,22)),
  overflow:names.filter(n=>n.scrollWidth>n.clientWidth+1).length};});
const off=await measure();
assert.ok(off.n>=8,'the shortcut names are in the page ('+off.n+'): '+off.sample.join(', '));
assert.equal(off.min,14,'with Larger text off they keep their own 14px ('+off.min+'px)');
const big=await p.$('#a11yBig');
assert.ok(big,'the Larger text toggle is in the page');
await big.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(700);
const on=await measure();
assert.equal(on.on,true,'Larger text is on');
assert.ok(on.min>=17,'every shortcut name follows the setting ('+on.min+'px)');
assert.equal(on.min,on.max,'they all grow by the same amount ('+on.min+' vs '+on.max+')');
assert.equal(on.overflow,0,'no shortcut name is clipped at the bigger size');
assert.deepEqual(errors,[]);
console.log('PASS All '+on.n+' keyboard shortcut names follow Larger text to '+on.min+'px, stay 14px with it off, and none is clipped');
});
