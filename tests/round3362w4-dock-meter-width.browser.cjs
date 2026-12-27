const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// The dock records its own size in two CSS variables that the note and the sleep pill position
// against. It is measured while its entrance animation has it scaled to 92%, so the recorded width
// is short, and everything that clears the dock is short with it.
const meter=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 return p.evaluate(async()=>{
  window.__vpCarVideo432=true;window.dispatchEvent(new Event('scroll'));
  await new Promise(r=>setTimeout(r,1300)); // the entrance animation is over
  const d=document.getElementById('playerDock');
  const cs=getComputedStyle(document.documentElement);
  const r=d.getBoundingClientRect();
  return {varW:parseFloat(cs.getPropertyValue('--vp-dock-w')),varH:parseFloat(cs.getPropertyValue('--vp-dock-h')),
   offsetW:d.offsetWidth,offsetH:d.offsetHeight,rectW:Math.round(r.width),rectH:Math.round(r.height),
   left:Math.round(r.left),innerW:innerWidth};
 });
};
const note=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 return p.evaluate(async()=>{
  window.__vpCarVideo432=true;window.dispatchEvent(new Event('scroll'));
  await new Promise(r=>setTimeout(r,1300));
  window.toast('Saved to Watch later, and the same video was already in your queue so it moved to the top instead of being added twice',9000);
  await new Promise(r=>setTimeout(r,700));
  const t=document.getElementById('vpToast'),d=document.getElementById('playerDock');
  const tb=t.getBoundingClientRect(),db=d.getBoundingClientRect();
  const x=Math.min(tb.right,db.right)-Math.max(tb.left,db.left);
  const y=Math.min(tb.bottom,db.bottom)-Math.max(tb.top,db.top);
  return {right:Math.round(tb.right),dockLeft:Math.round(db.left),overlap:x>2&&y>2,
   onScreen:tb.left>=0&&tb.right<=innerWidth+1&&tb.top>=0&&tb.bottom<=innerHeight+1};
 });
};
await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(300);
for(const [w,h] of [[1280,900],[390,844],[844,390]]){
 const m=await meter(w,h);
 assert.ok(m.offsetW>100,'the dock is on the page at '+w+'x'+h+' ('+m.offsetW+'px wide)');
 assert.equal(m.varW,m.offsetW,'the recorded dock width is the dock\'s real width at '+w+'x'+h+' (recorded '+m.varW+', real '+m.offsetW+', painted '+m.rectW+')');
 assert.equal(m.varH,m.offsetH,'the recorded dock height is the dock\'s real height at '+w+'x'+h+' (recorded '+m.varH+', real '+m.offsetH+')');
}
// A long note on a landscape phone sits beside the dock, and the gap has to hold for the whole note.
const landscape=await note(844,390);
assert.ok(landscape.onScreen,'the note stays on screen on a landscape phone');
assert.equal(landscape.overlap,false,'a long note on a landscape phone does not run under the dock (note right '+landscape.right+', dock left '+landscape.dockLeft+')');
const portrait=await note(390,844);
assert.equal(portrait.overlap,false,'the note does not run under the dock on a portrait phone');
assert.ok(portrait.onScreen,'the note stays on screen on a portrait phone');
assert.deepEqual(errors,[]);
console.log('PASS the dock records its real size ('+(await meter(1280,900)).varW+'px wide on a desktop window) and the note clears it');
});
