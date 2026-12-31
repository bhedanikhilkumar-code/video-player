const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3445: the seek bar's preview bubble is the only thing that names the time the pointer or the
// keyboard has landed on, and it stayed at 11px with Larger text on while the slider labels next to it
// grew to 17px.
await p.setViewportSize({width:390,height:844});
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(1600);
const m=()=>p.evaluate(()=>{const t=document.getElementById('lpThumbT'),th=document.getElementById('lpThumb');
 const card=document.getElementById('lp').getBoundingClientRect(),r=th.getBoundingClientRect();
 const lab=document.querySelector('#lpCtl .dl-lab');
 return {hidden:th.hidden,size:parseFloat(getComputedStyle(t).fontSize),
  label:lab?parseFloat(getComputedStyle(lab).fontSize):null,
  clipped:t.scrollWidth>t.clientWidth+1||t.scrollHeight>t.clientHeight+1,
  inside:r.left>=card.left-1&&r.right<=card.right+1,box:[Math.round(r.width),Math.round(r.height)],txt:t.textContent};});
await p.evaluate(()=>document.getElementById('lpSeekBar').focus());
await p.waitForTimeout(350);
const before=await m();
assert.equal(before.hidden,false,'the bubble is up while the bar has focus');
assert.equal(before.size,11,'it starts at the small size ('+before.size+'px)');
assert.equal(before.label,13,'and the slider label beside it starts at 13px');
await p.evaluate(()=>{const e=document.getElementById('a11yBig');if(e&&!e.checked)e.click();});
await p.waitForTimeout(800);
const after=await m();
assert.equal(after.label,17,'Larger text grows the slider label to 17px');
assert.ok(after.size>=16,'the bubble time follows Larger text instead of staying at 11px ('+after.size+'px)');
assert.equal(after.size,after.label,'and matches the label size it sits beside ('+after.size+'px)');
assert.equal(after.clipped,false,'the larger time is not clipped in the bubble');
assert.ok(after.inside,'and the wider bubble stays inside the card ('+after.box.join('x')+')');
assert.equal(errors.length,0,'no console errors: '+errors.join(' | '));
console.log('PASS seek bubble time follows Larger text ('+before.size+'px to '+after.size+'px), box '+after.box.join('x')+', inside the card');
process.exit(0);});
