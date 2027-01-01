const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3375: the header chip row used to scroll sideways on a phone, and a scroller clips what sticks out of it, so
// the chips' keyboard focus ring - drawn 2px outside the chip with a 2px offset - lost its top and bottom edge. The
// row kept 5px of room above and below its chips, cancelled by a negative margin, so the header did not grow.
// Round 8384 removed the sideways rail: the row wraps, so it is no longer a scroller and cannot clip the ring. What
// this file asserts now is the property a person sees - the row does not scroll, the focused chip's ring is whole
// inside the header, and taking focus does not move the page below it.
const probe=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(600);
 return p.evaluate(()=>{
  const row=document.querySelector('.head-actions');
  const chip=row.querySelector('#palBtn')||row.querySelector('.chip');
  const head=document.querySelector('.site-head');
  const cardTopBefore=Math.round(document.querySelector('main section').getBoundingClientRect().top);
  if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
  chip.focus();
  const cs=getComputedStyle(chip),r=chip.getBoundingClientRect(),nr=row.getBoundingClientRect(),hr=head.getBoundingClientRect();
  const pad=parseFloat(cs.outlineOffset)||0; // the ring's outer edge sits this far from the box; a negative offset puts it inside
  return {outline:cs.outline,chip:chip.id||chip.tagName,
   ringTop:Math.round((r.top-pad)-hr.top),ringBottom:Math.round(hr.bottom-(r.bottom+pad)),
   rowH:Math.round(nr.height),chipH:Math.round(r.height),headH:Math.round(hr.height),ringW:parseFloat(cs.outlineWidth)||0,
   cardTopBefore,cardTopAfter:Math.round(document.querySelector('main section').getBoundingClientRect().top),
   scrolls:row.scrollWidth>row.clientWidth+4};
 });
};
const seen=[];
for(const [w,h] of [[320,568],[390,844]]){
 const g=await probe(w,h);
 seen.push(w+'px: '+g.chip+' ring '+g.ringTop+'/'+g.ringBottom+'px inside the header, row '+g.rowH+'px, chips '+g.chipH+'px');
 assert.equal(g.scrolls,false,'the header chip row no longer scrolls sideways at '+w);
 // the ring is 3px now, so this asserts the property - a ring at least 2px wide, drawn as a solid line - instead of a
 // width that another round is free to change
 assert.ok(g.ringW>=2&&/solid/.test(g.outline),'the focused header chip still draws its ring at '+w+' ('+g.outline+')');
 assert.ok(g.ringTop>=0,'the focus ring is not cut at the top of the header at '+w+' (it sits '+g.ringTop+'px above)');
 assert.ok(g.ringBottom>=0,'the focus ring is not cut at the bottom of the header at '+w+' (it sits '+g.ringBottom+'px below)');
 assert.equal(g.cardTopAfter,g.cardTopBefore,'focusing a header chip does not move the page below it at '+w+' ('+g.cardTopAfter+'px vs '+g.cardTopBefore+'px)');
}
assert.deepEqual(errors,[]);
console.log('PASS the header chip focus ring is drawn whole without moving the header ('+seen.join('; ')+')');});
