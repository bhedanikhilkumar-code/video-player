// Round 6058 fix (w2): the row for the arrow keys is rewritten from the reader's seek step, but it was
// the one row in dtRender that never got its English words for the finder (the Shift and / rows beside
// it do). In Hindi or Gujarati the finder searched the stale English text - "5 seconds" matched a row
// showing 10, and "10 seconds" matched nothing.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>document.getElementById('langBtn').click());
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:15000});
await p.waitForTimeout(1200);
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi','switched to Hindi');
const ask=async(w)=>p.evaluate(q=>{
  document.getElementById('help').classList.remove('sec-collapsed');
  const inp=document.getElementById('scFind');inp.value=q;inp.dispatchEvent(new Event('input',{bubbles:true}));
  const li=document.getElementById('sc2');
  return {row:li.textContent.replace(/\s+/g,' ').trim(),visible:!li.hidden};
},w);
const shown=await ask('10 seconds');
assert.match(shown.row,/10/,'the row shows the step in Hindi, got: '+shown.row);
assert.equal(shown.visible,true,'typing "10 seconds" finds the row, got hidden');
const wrong=await ask('5 seconds');
assert.equal(wrong.visible,false,'typing "5 seconds" does not find the row that says 10');
assert.deepEqual(errors,[]);console.log('PASS the arrow-key row is found by the English words for the step it shows');});
