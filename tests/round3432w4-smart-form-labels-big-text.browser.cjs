const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3432: the smart-form cards ("Search in:", "Title contains", "Maximum minutes"...) grow their inputs
// to 16-18px under "Larger text" but the labels naming those fields stayed at 14px, so the one line that
// says what a field is for was the smallest text in the row.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
try{await open();}catch(e){}
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
await p.waitForTimeout(700);
const read=()=>p.evaluate(()=>{
 const labs=[...document.querySelectorAll('.smart-form262 label')].filter(l=>l.getBoundingClientRect().width>1&&!l.closest('[hidden]'));
 const sizes=labs.map(l=>Math.min(parseFloat(getComputedStyle(l).fontSize),
   ...[...l.querySelectorAll('span,strong,em,b')].filter(k=>k.getBoundingClientRect().width>1).map(k=>parseFloat(getComputedStyle(k).fontSize))));
 const inputs=[...document.querySelectorAll('.smart-form262 input,.smart-form262 select,.smart-form262 textarea')].filter(i=>i.getBoundingClientRect().width>1);
 return {on:document.documentElement.classList.contains('big-text'),n:labs.length,
  min:Math.min(...sizes),max:Math.max(...sizes),
  inputMin:Math.min(...inputs.map(i=>parseFloat(getComputedStyle(i).fontSize))),
  clipped:labs.filter(l=>l.scrollWidth>l.clientWidth+1).length,
  sample:labs.slice(0,4).map(l=>l.textContent.trim().slice(0,26))};});
const off=await read();
assert.ok(off.n>=8,'the smart-form field labels are in the page ('+off.n+'): '+off.sample.join(' | '));
assert.equal(off.min,14,'with Larger text off the labels keep their own 14px ('+off.min+'px)');
const big=await p.$('#a11yBig');
assert.ok(big,'the Larger text toggle is in the page');
await big.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(800);
const on=await read();
assert.equal(on.on,true,'Larger text is on');
assert.ok(on.inputMin>=16,'the inputs beside them grew ('+on.inputMin+'px)');
assert.ok(on.min>=17,'every field label follows the setting ('+on.min+'px)');
assert.equal(on.min,on.max,'they all grow by the same amount ('+on.min+' vs '+on.max+')');
assert.equal(on.clipped,0,'no field label is clipped at the bigger size');
assert.deepEqual(errors,[]);
console.log('PASS All '+on.n+' smart-form field labels follow Larger text from 14px to '+on.min+'px, keep 14px with it off, and none is clipped');
});
