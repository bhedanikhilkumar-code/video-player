const assert=require('node:assert/strict');const fx=require('./vp-fixtures.cjs');
// The two files are built here rather than read from /tmp, so this test runs on a clean checkout.
const firstFile=fx.clip('sample.mp4',5),secondFile=fx.clip('long.mp4',20);
require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3441: with two files queued, Previous is disabled on the first file and Next on the last, but both
// measured exactly like the live button (same colour, border, opacity 1, pointer cursor), so a tap did
// nothing and the card gave no sign the control was unavailable.
const look=()=>p.evaluate(()=>{
 const g=id=>{const el=document.getElementById(id);const cs=getComputedStyle(el);const r=el.getBoundingClientRect();
  return {disabled:el.disabled,opacity:parseFloat(cs.opacity),cursor:cs.cursor,color:cs.color,
   w:Math.round(r.width),h:Math.round(r.height),vis:r.width>0&&r.height>0};};
 return {prev:g('lpPrev'),next:g('lpNext')};});
await p.setViewportSize({width:390,height:844});
await p.setInputFiles('#lpFile',[firstFile,secondFile]);
await p.waitForTimeout(1600);
const first=await look();
assert.equal(first.prev.disabled,true,'on the first file Previous is disabled');
assert.equal(first.next.disabled,false,'and Next is live');
assert.ok(first.prev.opacity<=0.6,'a disabled Previous reads as disabled, not as a live button ('+first.prev.opacity+')');
assert.equal(first.prev.cursor,'not-allowed','and says so with the cursor ('+first.prev.cursor+')');
assert.ok(first.next.opacity>=0.95,'while the live Next keeps full strength ('+first.next.opacity+')');
assert.equal(first.next.cursor,'pointer','and its normal cursor');
await p.evaluate(()=>document.getElementById('lpNext').click());
await p.waitForTimeout(1400);
const last=await look();
assert.equal(last.next.disabled,true,'on the last file Next is disabled');
assert.ok(last.next.opacity<=0.6,'and reads as disabled too ('+last.next.opacity+')');
assert.equal(last.next.cursor,'not-allowed','with the cursor to match');
assert.ok(last.prev.opacity>=0.95,'while Previous is back to full strength ('+last.prev.opacity+')');
assert.deepEqual(errors,[]);
console.log('PASS The local card\'s disabled Previous / Next now reads as disabled ('+last.next.opacity+' opacity, '+last.next.cursor+')');
});
