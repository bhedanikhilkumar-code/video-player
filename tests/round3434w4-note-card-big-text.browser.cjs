const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3434: the "Good to know" note card ignored "Larger text" completely - its title and its body both
// stayed at 14px while the hints around it grew to 16px. The note is the only place that text appears, so it
// was the only carrier of its information and it did not follow the mode.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
try{await open();}catch(e){}
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
await p.waitForTimeout(700);
const read=()=>p.evaluate(()=>{
 const notes=[...document.querySelectorAll('.note')].filter(n=>n.getBoundingClientRect().width>1&&!n.closest('[hidden]'));
 if(!notes.length) return {missing:true};
 const note=notes[0];
 const texts=[note,...[...note.querySelectorAll('*')].filter(k=>k.getBoundingClientRect().width>1&&(k.textContent||'').trim()&&!k.children.length)];
 const sizes=texts.map(k=>parseFloat(getComputedStyle(k).fontSize));
 return {on:document.documentElement.classList.contains('big-text'),n:notes.length,
  min:Math.min(...sizes),max:Math.max(...sizes),
  clipped:texts.filter(k=>k.scrollWidth>k.clientWidth+1).length,
  title:(note.querySelector('strong')||note).textContent.trim().slice(0,20),
  body:(note.querySelector('div')||note).textContent.trim().slice(0,40)};});
const off=await read();
assert.ok(!off.missing,'the "Good to know" note is in the page');
assert.equal(off.on,false,'Larger text starts off');
assert.equal(off.min,14,'with the setting off the note keeps its own 14px ('+off.min+'px)');
assert.ok(off.body.length>10,'the note carries its own body text: '+off.body);
const big=await p.$('#a11yBig');
assert.ok(big,'the Larger text toggle is in the page');
await big.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(800);
const on=await read();
assert.equal(on.on,true,'Larger text is on');
assert.ok(on.min>=17,'the note title and body follow the setting ('+on.min+'px)');
assert.equal(on.min,on.max,'title and body grow together ('+on.min+' vs '+on.max+')');
assert.equal(on.clipped,0,'nothing in the note is clipped at the bigger size');
assert.deepEqual(errors,[]);
console.log('PASS The note card follows Larger text from '+off.min+'px to '+on.min+'px for both its title ("'+off.title+'") and body, and stays 14px with it off');
});
