const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3374: the section strip's chip row became the sideways scroller when the Back to top arrow moved
// beside it, and a scroller clips what sticks out of it. The chips' keyboard focus ring is drawn 2px
// outside the chip with a 2px offset, so the row cut its top and bottom edges off - the ring read as two
// vertical bars instead of a box. The row now keeps 5px of room above and below its chips without
// growing the strip.
const probe=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 await p.evaluate(()=>window.scrollTo(0,1200));await p.waitForTimeout(700);
 const g=await p.evaluate(()=>{
  const nav=document.getElementById('featNav'),band=document.getElementById('featBand');
  const chip=[...nav.children].find(c=>c.tagName==='A');
  chip.focus();
  const cs=getComputedStyle(chip),r=chip.getBoundingClientRect();
  const nr=nav.getBoundingClientRect(),br=band.getBoundingClientRect();
  const pad=(parseFloat(cs.outlineWidth)||0)+(parseFloat(cs.outlineOffset)||0);
  return {bandH:Math.round(br.height),rowH:Math.round(nr.height),chipH:Math.round(r.height),
   ringTop:Math.round((r.top-pad)-nr.top),ringBottom:Math.round(nr.bottom-(r.bottom+pad)),
   ringInBand:Math.round((r.top-pad)-br.top),outline:cs.outline};
 });
 return g;
};
const seen=[];
for(const [w,h] of [[320,568],[390,844]]){
 const g=await probe(w,h);
 seen.push(w+'px: ring '+g.outline+', '+g.ringTop+'px inside the row top, '+g.ringBottom+'px inside the bottom, strip '+g.bandH+'px');
 assert.match(g.outline,/2px/,`the focused chip still draws its 2px ring at ${w}`);
 assert.ok(g.ringTop>=0,`the focus ring's top edge is not cut off by the row at ${w} (it sits ${g.ringTop}px above the row)`);
 assert.ok(g.ringBottom>=0,`the focus ring's bottom edge is not cut off by the row at ${w} (it sits ${g.ringBottom}px below the row)`);
 assert.equal(g.bandH,58,`the strip does not grow to make room for the ring at ${w} (height ${g.bandH})`);
}
assert.deepEqual(errors,[]);
console.log('PASS the chip focus ring is drawn whole inside the strip ('+seen.join('; ')+')');
});
