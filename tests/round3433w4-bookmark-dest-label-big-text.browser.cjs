const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3433: the bookmark card's "Add to" label names the destination select. Under "Larger text" the
// select grows 15 -> 18px but the label stayed at 14px, so the only text saying what the select chooses was
// the smallest thing in the row.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
try{await open();}catch(e){}
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
await p.waitForTimeout(700);
const read=()=>p.evaluate(()=>{
 const lab=document.querySelector('#bmDestLab');
 if(!lab||lab.getBoundingClientRect().width<2) return {missing:true};
 const row=lab.closest('p')||lab.parentElement;
 const sel=row.querySelector('select');
 return {on:document.documentElement.classList.contains('big-text'),
  lab:parseFloat(getComputedStyle(lab).fontSize),
  sel:sel?parseFloat(getComputedStyle(sel).fontSize):0,
  text:lab.textContent.trim(),
  sw:lab.scrollWidth, cw:lab.clientWidth};});
const off=await read();
assert.ok(!off.missing,'the "Add to" label is in the page');
assert.equal(off.on,false,'Larger text starts off');
assert.equal(off.lab,14,'with the setting off the label keeps its own 14px ('+off.lab+'px)');
assert.ok(off.text.length>2,'the label carries its own text: '+off.text);
const big=await p.$('#a11yBig');
assert.ok(big,'the Larger text toggle is in the page');
await big.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(800);
const on=await read();
assert.equal(on.on,true,'Larger text is on');
assert.ok(on.sel>=18,'the destination select beside it grew ('+on.sel+'px)');
assert.ok(on.lab>=17,'the label follows the setting too ('+on.lab+'px)');
assert.equal(on.sw,on.cw,'the label does not overflow sideways ('+on.sw+' vs '+on.cw+')');
assert.deepEqual(errors,[]);
console.log('PASS The "Add to" label follows Larger text from '+off.lab+'px to '+on.lab+'px beside its '+on.sel+'px select, and stays 14px with it off');
});
