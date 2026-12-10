const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// The sleep timer's pill is a control. With the mini player docked on a wide window the dock is a
// panel down the right side, so lifting the pill by the dock's height parked it mid-screen.
const look=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 return p.evaluate(async()=>{
  window.__vpCarVideo432=true;window.dispatchEvent(new Event('scroll'));
  await new Promise(r=>setTimeout(r,650));
  const pill=document.getElementById('sleepPill');
  pill.classList.add('show');
  await new Promise(r=>setTimeout(r,350));
  window.toast('Sleep timer set for 30 minutes');
  await new Promise(r=>setTimeout(r,650));
  const d=document.getElementById('playerDock'),t=document.getElementById('vpToast');
  const pb=pill.getBoundingClientRect(),db=d.getBoundingClientRect(),tb=t.getBoundingClientRect();
  const hit=(a,b)=>{const x=Math.min(a.right,b.right)-Math.max(a.left,b.left);const y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);return x>2&&y>2;};
  return {innerH:innerHeight,pill:{top:Math.round(pb.top),bottom:Math.round(pb.bottom),left:Math.round(pb.left),right:Math.round(pb.right)},
   toast:{top:Math.round(tb.top),bottom:Math.round(tb.bottom),left:Math.round(tb.left),right:Math.round(tb.right)},
   dock:{top:Math.round(db.top),left:Math.round(db.left),h:Math.round(db.height)},
   gapBelowPill:Math.round(innerHeight-pb.bottom),pillOnDock:hit(pb,db),toastOnDock:hit(tb,db),toastOnPill:hit(tb,pb),
   pillOnScreen:pb.top>=0&&pb.bottom<=innerHeight+1&&pb.left>=0&&pb.right<=innerWidth+1,
   toastOnScreen:tb.top>=0&&tb.bottom<=innerHeight+1&&tb.left>=0&&tb.right<=innerWidth+1};
 });
};
await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(300);
for(const [w,h] of [[1280,900],[1040,800]]){
 const r=await look(w,h);
 assert.ok(r.pillOnScreen,'the sleep pill stays on screen at '+w+'x'+h);
 assert.equal(r.pillOnDock,false,'the sleep pill is not under the dock at '+w+'x'+h);
 assert.ok(r.gapBelowPill<=40,'the sleep pill sits at the bottom edge on a wide window: '+w+'x'+h+' leaves '+r.gapBelowPill+'px below it (dock is '+r.dock.h+'px tall at x '+r.dock.left+')');
 assert.equal(r.toastOnPill,false,'the note still clears the sleep pill at '+w+'x'+h);
 assert.equal(r.toastOnDock,false,'the note still clears the dock at '+w+'x'+h);
 assert.ok(r.toastOnScreen,'the note stays on screen at '+w+'x'+h);
}
// Phones keep what they had: the pill above the dock in portrait, beside it in landscape.
const portrait=await look(390,844);
assert.equal(portrait.pillOnDock,false,'the pill is not under the dock on a portrait phone');
assert.ok(portrait.pill.bottom<=portrait.dock.top+2,'on a portrait phone the pill still rides above the dock (pill bottom '+portrait.pill.bottom+', dock top '+portrait.dock.top+')');
assert.equal(portrait.toastOnPill,false,'on a portrait phone the note still clears the pill');
const landscape=await look(844,390);
assert.ok(landscape.pillOnScreen,'the pill stays on screen on a landscape phone');
assert.equal(landscape.pillOnDock,false,'the pill is not under the dock on a landscape phone');
assert.equal(landscape.toastOnPill,false,'on a landscape phone the note still clears the pill');
assert.deepEqual(errors,[]);
console.log('PASS the sleep pill keeps the bottom edge on a wide window (desktop gap '+(900-(await look(1280,900)).pill.bottom)+'px, portrait '+portrait.pill.bottom+'/'+portrait.dock.top+')');
});
