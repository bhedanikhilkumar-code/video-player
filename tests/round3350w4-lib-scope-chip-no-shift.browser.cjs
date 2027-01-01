const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const snap=()=>p.evaluate(()=>{
 const chips=[...document.querySelectorAll('#libScope button[data-scope]')];
 const box=document.getElementById('libScope').getBoundingClientRect();
 return {chips:chips.map(c=>{const b=c.getBoundingClientRect();return {s:c.getAttribute('data-scope'),
   x:Math.round((b.x-box.x)*100)/100,w:Math.round(b.width*100)/100,y:Math.round((b.y-box.y)*100)/100,
   weight:getComputedStyle(c).fontWeight,active:c.classList.contains('active')};}),
  rowH:Math.round(document.getElementById('libScope').getBoundingClientRect().height*100)/100};
});
for(const [w,h,tag] of [[1280,900,'desktop'],[390,844,'phone']]){
 await p.setViewportSize({width:w,height:h});
 await p.waitForTimeout(300);
 const before=await snap();
 await p.click('#libScope button[data-scope="favs"]');
 await p.mouse.move(2,2);
 await p.waitForTimeout(400);
 const after=await snap();
 assert.equal(after.chips.filter(c=>c.active).length,1,'exactly one scope chip is active on the '+tag);
 assert.equal(after.chips.find(c=>c.s==='favs').weight,'700','the chosen chip is still shown bold on the '+tag);
 before.chips.forEach((b,i)=>{
  const a=after.chips[i];
  assert.ok(Math.abs(a.x-b.x)<=0.5,'the '+b.s+' chip does not move sideways on the '+tag+' ('+b.x+' -> '+a.x+')');
  assert.ok(Math.abs(a.w-b.w)<=0.5,'and keeps its width ('+b.w+' -> '+a.w+')');
  assert.ok(Math.abs(a.y-b.y)<=0.5,'and its row ('+b.y+' -> '+a.y+')');
 });
 assert.ok(Math.abs(after.rowH-before.rowH)<=0.5,'the chip row keeps its height ('+before.rowH+' -> '+after.rowH+')');
 await p.click('#libScope button[data-scope="all"]');
 await p.mouse.move(2,2);
 await p.waitForTimeout(400);
}
assert.deepEqual(errors,[]);
console.log('PASS tapping a search scope does not move the row');
});
