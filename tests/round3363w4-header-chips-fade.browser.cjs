const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3363 gave the header chip row a soft edge on the side that had more chips, because on a phone the row
// scrolled sideways and ended on a chip cut in half with nothing saying more was there. Round 8384 removed the
// sideways rail: the chips wrap onto more rows, so no chip is cut and there is no side with more chips to point at.
// The soft-edge machinery is still in the page for rows that do scroll; what is asserted here is that this row no
// longer needs it, at the two phone widths and on a wide window.
const state=()=>p.evaluate(()=>{
 const row=document.querySelector('.head-actions');
 const s=getComputedStyle(row);
 return {scrollW:row.scrollWidth,clientW:row.clientWidth,max:row.scrollWidth-row.clientWidth,cls:row.className,
  mask:(s.maskImage&&s.maskImage!=='none')?s.maskImage:((s.webkitMaskImage&&s.webkitMaskImage!=='none')?s.webkitMaskImage:'none')};
});
for(const [w,h] of [[390,844],[320,568],[1280,900]]){
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(600);
 const s=await state();
 assert.ok(s.max<=2,'the header chips fit the row at '+w+'px, so none is cut ('+s.scrollW+' content in a '+s.clientW+' box)');
 assert.doesNotMatch(s.cls,/hm-more/,'no soft edge is needed at '+w+'px');
 assert.equal(s.mask,'none','nothing is painted over the row at '+w+'px');
}
assert.deepEqual(errors,[]);
console.log('PASS the header chip row wraps, so no chip is cut and no soft edge is painted at 320, 390 or 1280px');});
