const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// A note that runs under the docked player loses its last words. The dock is a right-hand panel on a
// wide window, so a wide centred note reaches into it and the dock paints over the end of the text.
const LONG='Saved to Watch later, and the same video was already in your queue so it moved to the top instead of being added twice';
const note=async(w,h,msg)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 return p.evaluate(async(m)=>{
  window.__vpCarVideo432=true;window.dispatchEvent(new Event('scroll'));
  await new Promise(r=>setTimeout(r,650));
  window.toast(m,9000);
  await new Promise(r=>setTimeout(r,700));
  const t=document.getElementById('vpToast'),d=document.getElementById('playerDock');
  const tb=t.getBoundingClientRect(),db=d.getBoundingClientRect();
  const xO=Math.min(tb.right,db.right)-Math.max(tb.left,db.left);
  const yO=Math.min(tb.bottom,db.bottom)-Math.max(tb.top,db.top);
  return {left:Math.round(tb.left),right:Math.round(tb.right),top:Math.round(tb.top),bottom:Math.round(tb.bottom),w:Math.round(tb.width),
   innerW:innerWidth,innerH:innerHeight,dock:{left:Math.round(db.left),top:Math.round(db.top)},
   overlap:!!(xO>2&&yO>2),overlapPx:Math.round(xO),
   onScreen:tb.top>=0&&tb.bottom<=innerHeight+1&&tb.left>=0&&tb.right<=innerWidth+1};
 },msg);
};
await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(300);
for(const [w,h] of [[1280,900],[1100,800],[1040,800]]){
 const r=await note(w,h,LONG);
 assert.ok(r.onScreen,'the note stays on screen at '+w+'x'+h);
 assert.equal(r.overlap,false,'a long note does not run under the dock at '+w+'x'+h+' (note right '+r.right+', dock left '+r.dock.left+', '+r.overlapPx+'px inside it)');
 assert.ok(r.right<=r.dock.left-12,'a long note stops clear of the dock column at '+w+'x'+h);
 const s=await note(w,h,'Saved');
 assert.equal(s.overlap,false,'a short note stays clear of the dock at '+w+'x'+h);
}
// A phone keeps what it had: the note rides above the dock in portrait, beside it in landscape.
const portrait=await note(390,844,LONG);
assert.equal(portrait.overlap,false,'the note does not run under the dock on a portrait phone');
assert.ok(portrait.bottom<=844,'the note stays on screen on a portrait phone');
const landscape=await note(844,390,LONG);
assert.equal(landscape.overlap,false,'the note does not run under the dock on a landscape phone');
assert.ok(landscape.onScreen,'the note stays on screen on a landscape phone');
assert.deepEqual(errors,[]);
console.log('PASS a long note never runs under the docked player (desktop right '+(await note(1280,900,LONG)).right+' vs dock '+(await note(1280,900,LONG)).dock.left+')');
});
