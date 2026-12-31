const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3373: the Back to top arrow is a 36px circle inside the sticky strip. Apple's touch guidance (and
// this app's own 44px rule for its other controls) wants a 44px target, so the button carries an invisible
// 44x44 hit area around the visible circle. The strip must not grow taller, the arrow must not creep over
// the first chip, and the scroll-progress ring must stay centred on the visible circle, not the hit area.
const probe=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 await p.evaluate(()=>window.scrollTo(0,3000));await p.waitForTimeout(1500);
 const geo=await p.evaluate(()=>{
  const b=document.getElementById('toTop'),band=document.getElementById('featBand'),nav=document.getElementById('featNav');
  const br=b.getBoundingClientRect(),dr=band.getBoundingClientRect(),nr=nav.getBoundingClientRect();
  const cx=br.left+br.width/2, cy=br.top+br.height/2;
  const hit=(x,y)=>{const el=document.elementFromPoint(Math.round(x),Math.round(y));return !!(el&&(el.id==='toTop'||el.closest&&el.closest('#toTop')));};
  // a 44px target reaches 22px from the centre on each axis; the visible circle reaches 18px
  const pts={left:hit(cx-21,cy),right:hit(cx+21,cy),top:hit(cx,cy-21),bottom:hit(cx,cy+21),
   corner:hit(cx-19,cy-19),outLeft:hit(cx-25,cy),outTop:hit(cx,cy-25)};
  const pb=getComputedStyle(b,'::before');
  const ringW=Math.round(parseFloat(pb.width)),ringH=Math.round(parseFloat(pb.height));
  return {btn:{w:Math.round(br.width),h:Math.round(br.height),l:Math.round(br.left),r:Math.round(br.right)},
   band:{h:Math.round(dr.height),t:Math.round(dr.top)},row:{l:Math.round(nr.left)},pts,
   ring:{w:ringW,h:ringH,cx:Math.round((br.left+br.width/2)*10)/10,cy:Math.round((br.top+br.height/2)*10)/10},
   gap:Math.round(nr.left-br.right)};
 });
 return geo;
};
const seen=[];
for(const [w,h] of [[320,568],[390,844]]){
 const g=await probe(w,h);
 seen.push(w+'px: arrow '+g.btn.w+'x'+g.btn.h+', hit 44 (left '+g.pts.left+' right '+g.pts.right+' top '+g.pts.top+' bottom '+g.pts.bottom+'), strip '+g.band.h+'px tall, gap to chips '+g.gap+'px');
 assert.equal(g.btn.w,36,'the visible arrow stays 36px wide at '+w+' ('+JSON.stringify(g.btn)+')');
 assert.equal(g.band.h,58,'the strip does not grow taller to fit the 44px target at '+w+' (height '+g.band.h+')');
 assert.equal(g.pts.left&&g.pts.right&&g.pts.top&&g.pts.bottom,true,'the target reaches 44px around the arrow at '+w+' ('+JSON.stringify(g.pts)+')');
 assert.equal(g.pts.corner,true,'the corners of the 44px square belong to the arrow at '+w+' ('+JSON.stringify(g.pts)+')');
 assert.equal(g.pts.outLeft||g.pts.outTop,false,'the target does not reach past 44px at '+w+' ('+JSON.stringify(g.pts)+')');
 assert.ok(g.gap>=1,'the arrow keeps a gap to the first chip at '+w+' (gap '+g.gap+'px)');
 assert.equal(g.ring.w,40,'the progress ring stays 40px on the visible circle at '+w+' ('+JSON.stringify(g.ring)+')');
 // a real tap at the outer corner of the target must work, not just hit testing
 await p.evaluate(()=>window.scrollTo(0,3000));await p.waitForTimeout(600);
 const t=await p.evaluate(()=>{const b=document.getElementById('toTop'),r=b.getBoundingClientRect();return {x:r.left+r.width/2-20,y:r.top+r.height/2-20};});
 await p.mouse.click(t.x,t.y);await p.waitForTimeout(1200);
 const y=await p.evaluate(()=>Math.round(window.scrollY));
 assert.ok(y<200,'a tap 20px off-centre still scrolls back to the top at '+w+' (scrollY '+y+')');
}
assert.deepEqual(errors,[]);
console.log('PASS the Back to top arrow has a 44px target inside the 58px strip ('+seen.join('; ')+')');
});
