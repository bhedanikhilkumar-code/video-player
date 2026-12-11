const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3435: the rough-title card half-follows "Larger text". Its summary grows 15 -> 18px and its hints
// 13 -> 16px, but the field label stayed at 13px and the input itself at 16px - the label is the only text
// that says what the field takes, and the field is where the person types.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
try{await open();}catch(e){}
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
await p.waitForTimeout(700);
const read=()=>p.evaluate(()=>{
 const card=document.querySelector('#roughTitle490');
 if(!card) return {missing:true};
 const lab=card.querySelector('label');
 const inp=card.querySelector('input');
 if(!lab||!inp) return {missing:true};
 return {on:document.documentElement.classList.contains('big-text'),
  lab:parseFloat(getComputedStyle(lab).fontSize),
  inp:parseFloat(getComputedStyle(inp).fontSize),
  sum:parseFloat(getComputedStyle(card.querySelector('summary')).fontSize),
  labText:lab.textContent.trim(),
  labClip:lab.scrollWidth-lab.clientWidth,
  cardOverflow:card.scrollWidth-card.clientWidth};});
const off=await read();
assert.ok(!off.missing,'the rough-title card has its label and input');
assert.equal(off.on,false,'Larger text starts off');
assert.equal(off.lab,13,'with the setting off the label keeps its own 13px ('+off.lab+'px)');
assert.equal(off.inp,16,'with the setting off the input keeps its own 16px ('+off.inp+'px)');
assert.ok(off.labText.length>2,'the label carries its own text: '+off.labText);
const big=await p.$('#a11yBig');
assert.ok(big,'the Larger text toggle is in the page');
await big.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(800);
const on=await read();
assert.equal(on.on,true,'Larger text is on');
assert.ok(on.sum>=18,'the card summary grew ('+on.sum+'px)');
assert.ok(on.lab>=17,'the field label follows the setting ('+on.lab+'px)');
assert.ok(on.inp>=18,'the input follows the setting too ('+on.inp+'px)');
assert.ok(on.labClip<=0,'the label does not overflow sideways ('+on.labClip+'px)');
assert.ok(on.cardOverflow<=0,'the card does not overflow at the bigger size ('+on.cardOverflow+'px)');
assert.deepEqual(errors,[]);
console.log('PASS The rough-title card follows Larger text throughout: label '+off.lab+' -> '+on.lab+'px, input '+off.inp+' -> '+on.inp+'px, summary '+on.sum+'px, nothing clipped');
});
