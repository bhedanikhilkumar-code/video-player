const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3366: the note is centred with left:50% and carries no width, so it shrinks to fit inside
// the space left of that 50% - half the viewport. A long message on a phone therefore collapsed into
// a narrow column instead of a wide card: 160px wide and 8 lines tall at 320, 195px at 390.
const probe=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 return p.evaluate(async()=>{
  window.__vpCarVideo432=true;window.dispatchEvent(new Event('scroll'));
  await new Promise(r=>setTimeout(r,1300)); // the dock's entrance animation is over
  window.toast('Saved to Watch later, and the same video was already in your queue so it moved to the top',9000);
  await new Promise(r=>setTimeout(r,600));
  const t=document.getElementById('vpToast');
  const r=t.getBoundingClientRect();
  const cs=getComputedStyle(t);
  return {w:Math.round(r.width),h:Math.round(r.height),left:Math.round(r.left),right:Math.round(r.right),
   innerW:innerWidth,visible:cs.opacity==='1',lines:Math.round(r.height/21)};
 });
};
const seen=[];
for(const [w,h] of [[320,568],[390,844]]){
 const r=await probe(w,h);
 assert.equal(r.visible,true,'the note is showing at '+w+'x'+h);
 seen.push(w+'px: '+r.w+' wide, '+r.lines+' lines');
 assert.ok(r.w>=Math.round(w*0.8),'a long note uses most of the phone width at '+w+'x'+h+' ('+r.w+'px of '+w+', '+r.lines+' lines)');
 assert.ok(r.left>=0&&r.right<=w+1,'the note stays on screen at '+w+'x'+h+' (left '+r.left+', right '+r.right+')');
}
assert.deepEqual(errors,[]);
console.log('PASS a long note stays a wide card on a phone ('+seen.join('; ')+')');
});
