const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Where the note lands with the mini player docked. The dock is a right-hand panel on a wide
// window, so lifting the note by the dock's height parks it in the middle of the screen.
const place=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 return p.evaluate(async()=>{
  window.__vpCarVideo432=true;window.dispatchEvent(new Event('scroll'));
  await new Promise(r=>setTimeout(r,650));
  window.toast('Saved to Watch later');
  await new Promise(r=>setTimeout(r,650));
  const t=document.getElementById('vpToast'),d=document.getElementById('playerDock');
  const tb=t.getBoundingClientRect(),db=d.getBoundingClientRect();
  const xO=Math.min(tb.right,db.right)-Math.max(tb.left,db.left);
  const yO=Math.min(tb.bottom,db.bottom)-Math.max(tb.top,db.top);
  return {innerH:innerHeight,innerW:innerWidth,top:Math.round(tb.top),bottom:Math.round(tb.bottom),
   left:Math.round(tb.left),right:Math.round(tb.right),w:Math.round(tb.width),
   dock:{top:Math.round(db.top),left:Math.round(db.left),right:Math.round(db.right),h:Math.round(db.height)},
   overlaps:!!(xO>2&&yO>2),onScreen:tb.top>=0&&tb.bottom<=innerHeight+1&&tb.left>=0&&tb.right<=innerWidth+1};
 });
};
await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(300);
for(const [w,h] of [[1280,900],[1040,800]]){
 const r=await place(w,h);
 assert.ok(r.onScreen,'the note stays on screen at '+w+'x'+h+' ('+JSON.stringify(r)+')');
 assert.equal(r.overlaps,false,'the note does not sit under the dock at '+w+'x'+h);
 assert.ok(r.innerH-r.bottom<=40,'the note sits at the bottom edge on a wide window, not floating mid-screen: '+w+'x'+h+' leaves '+(r.innerH-r.bottom)+'px below it (dock is '+r.dock.h+'px tall at x '+r.dock.left+')');
 assert.ok(r.right<=r.dock.left-12,'the note stops clear of the dock column at '+w+'x'+h+' (note right '+r.right+', dock left '+r.dock.left+')');
}
// A phone keeps the behaviour it has: the note rides above the dock in portrait, and sits beside
// it on a landscape phone.
const portrait=await place(390,844);
assert.equal(portrait.overlaps,false,'the note does not sit under the dock on a portrait phone');
assert.ok(portrait.bottom<=portrait.dock.top+2,'on a portrait phone the note still rides above the dock (bottom '+portrait.bottom+', dock top '+portrait.dock.top+')');
const landscape=await place(844,390);
assert.equal(landscape.overlaps,false,'the note does not sit under the dock on a landscape phone');
assert.ok(landscape.onScreen,'the note stays on screen on a landscape phone');
assert.deepEqual(errors,[]);
console.log('PASS the docked player no longer floats the note mid-screen on a wide window (wide bottom gap '+(900-(await place(1280,900)).bottom)+'px, portrait '+portrait.bottom+'/'+portrait.dock.top+')');
});
