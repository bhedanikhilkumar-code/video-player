const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3365: the room the page keeps clear at the bottom for the floating mini player was a fixed
// 316px, but the dock is taller than that on a phone - 351px at 320 and at 390 wide - so the last
// rows of the page still ended behind it: at full scroll the footer's bottom edge sat 3px under the
// dock's top edge on both. The dock already records its real size in --vp-dock-h; the reserved room
// has to follow it instead of a constant.
const probe=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 await p.evaluate(async()=>{
  window.__vpCarVideo432=true;window.dispatchEvent(new Event('scroll'));
  await new Promise(r=>setTimeout(r,1300)); // the entrance animation is over
  window.scrollTo(0,document.body.scrollHeight);
  await new Promise(r=>setTimeout(r,700));
 });
 return p.evaluate(()=>{
  const d=document.getElementById('playerDock'),f=document.querySelector('footer');
  const db=d.getBoundingClientRect(),fb=f.getBoundingClientRect();
  return {dockH:d.offsetHeight,dockTop:Math.round(db.top),dockBottom:Math.round(db.bottom),
   footerBottom:Math.round(fb.bottom),
   pad:parseFloat(getComputedStyle(document.body).paddingBottom),
   spb:parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom),
   atMax:Math.round(window.scrollY+innerHeight)>=Math.round(document.body.scrollHeight)-1,
   miniOn:document.documentElement.classList.contains('mini-on'),innerH:innerHeight};
 });
};
const seen=[];
for(const [w,h] of [[320,568],[390,844]]){
 const r=await probe(w,h);seen.push(r.dockH);
 assert.equal(r.miniOn,true,'the player is docked at '+w+'x'+h);
 assert.ok(r.dockH>200,'the dock is on screen at '+w+'x'+h+' ('+r.dockH+'px tall)');
 assert.ok(r.atMax,'the page reaches its end at '+w+'x'+h);
 assert.ok(r.pad>=r.dockH,'the page keeps the dock\'s own height clear at the bottom at '+w+'x'+h+' (padding '+r.pad+', dock '+r.dockH+')');
 assert.ok(r.footerBottom<=r.dockTop-8,'the end of the page stays above the dock at '+w+'x'+h+' (footer bottom '+r.footerBottom+', dock top '+r.dockTop+')');
 assert.ok(r.spb>=r.dockH,'the scroll padding clears the dock too at '+w+'x'+h+' ('+r.spb+'px)');
}
assert.deepEqual(errors,[]);
console.log('PASS the end of the page clears the docked player ('+seen.join('px, ')+'px dock)');
});
