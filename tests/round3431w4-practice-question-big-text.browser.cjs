const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3431: in the shortcut practice card the description and the answer chips follow "Larger text" but
// the question itself did not - it stayed at 14px while everything around it grew. The question is the one
// line that says what to answer, so it has to follow the setting too.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
try{await open();}catch(e){}
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
await p.waitForTimeout(600);
const read=()=>p.evaluate(()=>{
 const q=document.querySelector('#practiceQuestion');
 if(!q) return {missing:true};
 const card=q.closest('details');
 const chip=[...card.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width>1)[0];
 return {on:document.documentElement.classList.contains('big-text'),
  q:parseFloat(getComputedStyle(q).fontSize), chip:chip?parseFloat(getComputedStyle(chip).fontSize):0,
  text:(q.textContent||'').trim(), lines:q.getBoundingClientRect().height,
  sw:q.scrollWidth, cw:q.clientWidth,
  cardOverflow:card.scrollWidth-card.clientWidth};});
const off=await read();
assert.ok(!off.missing,'the practice question is in the page');
assert.equal(off.on,false,'Larger text starts off');
assert.equal(off.q,14,'with the setting off the question keeps its own 14px ('+off.q+'px)');
assert.ok(off.text.length>10,'the question carries its own text: '+off.text);
const big=await p.$('#a11yBig');
assert.ok(big,'the Larger text toggle is in the page');
await big.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(700);
const on=await read();
assert.equal(on.on,true,'Larger text is on');
assert.ok(on.chip>=17,'the answer chips grew ('+on.chip+'px)');
assert.ok(on.q>=18,'the question follows the setting too ('+on.q+'px)');
assert.ok(on.q>off.q,'the question is visibly bigger than it was ('+off.q+' -> '+on.q+'px)');
assert.equal(on.sw,on.cw,'the question does not overflow sideways ('+on.sw+' vs '+on.cw+')');
assert.ok(on.cardOverflow<=0,'the card does not overflow at the bigger size ('+on.cardOverflow+'px)');
assert.deepEqual(errors,[]);
console.log('PASS The practice question follows Larger text from '+off.q+'px to '+on.q+'px, still 14px with it off, and the card does not overflow');
});
