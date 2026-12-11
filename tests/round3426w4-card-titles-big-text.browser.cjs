const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3426: the card titles of the r239 family are set at a fixed 16px, so "Larger text" grew the body
// text to 18px and left every one of the 71 card titles where it was - the only text on the page that
// ignored the setting, and the label of the card you tap to open. They follow it now.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
try{await open();}catch(e){}
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
const measure=()=>p.evaluate(()=>{
 const ts=[...document.querySelectorAll('.r239-card>summary')].filter(t=>t.getBoundingClientRect().width>1);
 const sizes=ts.map(t=>parseFloat(getComputedStyle(t).fontSize));
 return {on:document.documentElement.classList.contains('big-text'),n:ts.length,
  min:sizes.length?Math.min(...sizes):0,max:sizes.length?Math.max(...sizes):0,
  body:parseFloat(getComputedStyle(document.querySelector('.wrap')).fontSize),
  overflow:ts.filter(t=>t.scrollWidth>t.clientWidth+1).map(t=>(t.textContent||'').trim().slice(0,20))};});
const off=await measure();
assert.ok(off.n>=60,'the card titles are in the page ('+off.n+')');
assert.equal(off.min,16,'with Larger text off every card title keeps its own 16px ('+off.min+'px)');
assert.equal(off.max,16,'and they are all the same size with it off ('+off.max+'px)');
const big=await p.$('#a11yBig');
assert.ok(big,'the Larger text toggle is in the page');
await big.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(700);
const on=await measure();
assert.equal(on.on,true,'Larger text is on');
assert.ok(on.body>=18,'the body text really is bigger in this mode ('+on.body+'px)');
assert.ok(on.min>=19,'every card title follows the setting ('+on.min+'px)');
assert.equal(on.min,on.max,'they all grow by the same amount ('+on.min+' vs '+on.max+')');
assert.deepEqual(on.overflow,[],'no card title overflows its card at the bigger size: '+on.overflow.join(', '));
assert.deepEqual(errors,[]);
console.log('PASS All '+on.n+' card titles follow Larger text to '+on.min+'px, stay 16px with it off, and none overflows');
});
