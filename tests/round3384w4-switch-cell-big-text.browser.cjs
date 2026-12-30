const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3384: the single-switch card draws its nine cells at a fixed 13px, so the Larger text setting never
// reached the labels a user actually reads there ("Play or pause", "Back 10 seconds"). They now follow the
// setting like the rest of the card text, and the grid still holds its shape.
const read=async(w)=>{
 await p.setViewportSize({width:w,height:900});await p.waitForTimeout(400);
 const snap=()=>p.evaluate(()=>{
  const card=document.getElementById('switchCard431');
  if(!card)return {missing:true};
  if(card.tagName==='DETAILS')card.open=true;
  const cells=[...card.querySelectorAll('.switch-cell431')];
  const fs=cells.map(c=>+parseFloat(getComputedStyle(c).fontSize).toFixed(1));
  const hs=cells.map(c=>+c.getBoundingClientRect().height.toFixed(1));
  const cr=card.getBoundingClientRect();
  const grid=card.querySelector('.switch-grid431');
  return {n:cells.length,fs,minH:Math.min(...hs),cardW:+cr.width.toFixed(1),gridW:grid?+grid.getBoundingClientRect().width.toFixed(1):null,vw:innerWidth,big:document.documentElement.classList.contains('big-text')};
 });
 const off=await snap();
 await p.evaluate(()=>{const b=document.getElementById('a11yBig');if(b&&!b.checked)b.click();else document.documentElement.classList.add('big-text');});
 await p.waitForTimeout(350);
 const on=await snap();
 await p.evaluate(()=>{const b=document.getElementById('a11yBig');if(b&&b.checked)b.click();else document.documentElement.classList.remove('big-text');});
 await p.waitForTimeout(250);
 return {off,on};
};
for(const w of [390,768]){
 const r=await read(w);
 assert.ok(!r.off.missing,'the single-switch card is on the page at '+w+'px');
 assert.ok(r.off.n>=6,'the card has its cells at '+w+'px ('+r.off.n+')');
 assert.ok(r.on.big,'the Larger text setting turned on at '+w+'px');
 assert.deepEqual(r.on.fs.map(f=>f>=15),[true,true,true,true,true,true,true,true,true].slice(0,r.on.n),'every switch cell grows with the setting at '+w+'px ('+JSON.stringify(r.on.fs)+' was '+JSON.stringify(r.off.fs)+')');
 assert.ok(r.on.minH>=44,'the cells keep their 44px minimum at '+w+'px ('+r.on.minH+')');
 assert.ok(r.on.gridW<=r.on.cardW+1,'the grid still fits its card at '+w+'px ('+r.on.gridW+' in '+r.on.cardW+')');
 assert.ok(r.on.cardW<=r.on.vw,'the card fits the viewport at '+w+'px ('+r.on.cardW+')');
}
assert.deepEqual(errors,[]);
console.log('PASS switch cells follow Larger text at 390 and 768 (was 13px, now 16px)');
});
