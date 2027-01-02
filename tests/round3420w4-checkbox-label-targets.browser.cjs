const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3420: "Bigger tap targets" raised the downloader's .dl-chk rows but left every other checkbox
// label at its normal height, so 21 of 68 checkboxes kept a 30px row you tap instead of the app's own
// 44px line. Measured at 390 wide with the toggle on: the label row is the target, so it is what has to
// reach 44px.
await p.setViewportSize({width:390,height:844});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
try{await open();}catch(e){}
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
const measure=()=>p.evaluate(()=>{
 const boxes=[...document.querySelectorAll('input[type="checkbox"]')].filter(e=>{const b=e.getBoundingClientRect();return b.width>1&&b.height>1&&!e.closest('[hidden]');});
 const rows=boxes.map(e=>{const b=e.getBoundingClientRect(),lab=e.closest('label'),lb=lab?lab.getBoundingClientRect():null;
  return {id:e.id||'(no id)',target:Math.round(lb?lb.height:b.height),inLabel:!!lab};});
 return {on:document.documentElement.classList.contains('big-tap'),total:rows.length,
  short:rows.filter(r=>r.target<44).map(r=>r.id+'='+r.target)};});
const before=await measure();
assert.ok(before.total>=60,'the app has its checkboxes in the page ('+before.total+')');
const tap=await p.$('#a11yTap');
assert.ok(tap,'the Bigger tap targets toggle is in the page');
await tap.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(700);
const on=await measure();
assert.equal(on.on,true,'Bigger tap targets is on');
assert.ok(on.total>=60,'the same checkboxes are measured with the toggle on ('+on.total+')');
assert.deepEqual(on.short,[],'every checkbox row reaches the 44px line with Bigger tap targets on, still short: '+on.short.join(', '));
// The toggle off restores the normal rows: the fix belongs to the mode, not to every screen.
await tap.evaluate(e=>{if(e.checked)e.click();});
await p.waitForTimeout(700);
const off=await measure();
assert.equal(off.on,false,'Bigger tap targets is off again');
assert.ok(off.short.length>0,'the normal rows are back to their own size ('+off.short.length+' under 44px)');
assert.deepEqual(errors,[]);
console.log('PASS Every checkbox row reaches 44px with Bigger tap targets on ('+on.total+' rows), and the normal rows come back with it off');
});
