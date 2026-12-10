const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3375: the header chip row scrolls sideways on a phone, and a scroller clips what sticks out of it.
// The chips' keyboard focus ring is drawn 2px outside the chip with a 2px offset, so the row cut the top
// and bottom of the ring off. The row now keeps 5px of room above and below its chips, cancelled by a
// negative margin, so the header does not grow.
const probe=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(600);
 const g=await p.evaluate(()=>{
  const row=document.querySelector('.head-actions');
  const chip=row.querySelector('#palBtn')||row.querySelector('.chip');
  chip.focus();
  const cs=getComputedStyle(chip),r=chip.getBoundingClientRect(),nr=row.getBoundingClientRect(),rcs=getComputedStyle(row);
  const pad=parseFloat(cs.outlineOffset)||0; // the ring's outer edge sits this far from the box; a negative offset puts it inside
  const pt=parseFloat(rcs.paddingTop)||0, mt=parseFloat(rcs.marginTop)||0;
  return {outline:cs.outline,chip:chip.id||chip.tagName,
   ringTop:Math.round((r.top-pad)-nr.top),ringBottom:Math.round(nr.bottom-(r.bottom+pad)),
   rowH:Math.round(nr.height),chipH:Math.round(r.height),padTop:pt,marginTop:mt,
   ringLeft:Math.round((r.left-pad)-nr.left),ringRight:Math.round(nr.right-(r.right+pad)),
   outerH:Math.round(nr.height+mt+(parseFloat(rcs.marginBottom)||0)),
   scrolls:row.scrollWidth>row.clientWidth+4};
 });
 return g;
};
const seen=[];
for(const [w,h] of [[320,568],[390,844]]){
 const g=await probe(w,h);
 seen.push(w+'px: '+g.chip+' ring '+g.ringTop+'/'+g.ringBottom+'px inside the row, row '+g.rowH+'px (padding '+g.padTop+', margin '+g.marginTop+'), chips '+g.chipH+'px');
 assert.equal(g.scrolls,true,'the header chip row still scrolls sideways at '+w);
 assert.match(g.outline,/2px/,'the focused header chip still draws its ring at '+w);
 assert.ok(g.ringTop>=0,'the focus ring is not cut at the top of the header row at '+w+' (it sits '+g.ringTop+'px above)');
 assert.ok(g.ringBottom>=0,'the focus ring is not cut at the bottom of the header row at '+w+' (it sits '+g.ringBottom+'px below)');
 assert.equal(g.outerH,g.chipH,'the header row keeps its height, so the page below does not move at '+w+' (outer '+g.outerH+'px vs chips '+g.chipH+'px)');
 const ends=await p.evaluate(()=>{
  const row=document.querySelector('.head-actions'),chips=[...row.querySelectorAll('.chip')];
  const measure=(chip)=>{chip.focus();const cs=getComputedStyle(chip),r=chip.getBoundingClientRect(),nr=row.getBoundingClientRect();
   const pad=parseFloat(cs.outlineOffset)||0;
   return {l:Math.round((r.left-pad)-nr.left),r:Math.round(nr.right-(r.right+pad))};};
  row.scrollLeft=0; const first=measure(chips[0]);
  row.scrollLeft=row.scrollWidth; const last=measure(chips[chips.length-1]);
  return {first,last};
 });
 assert.ok(ends.first.l>=0,'a header chip at the row\'s start keeps its whole ring at '+w+' (left '+ends.first.l+'px outside)');
 assert.ok(ends.last.r>=0,'a header chip at the row\'s end keeps its whole ring at '+w+' (right '+ends.last.r+'px outside)');
}
assert.deepEqual(errors,[]);
console.log('PASS the header chip focus ring is drawn whole without growing the header ('+seen.join('; ')+')');
});
