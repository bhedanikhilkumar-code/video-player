const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3444: Home, End, PageUp and PageDown are seeked by the page-wide playback keys, not by the
// seek bar, so the bar's preview bubble kept the time it had when the bar took focus. A focused
// slider showed "0:00" in the bubble with the playhead already at the end of the file.
const lfmt=s=>{s=Math.floor(s);const h=Math.floor(s/3600),m=Math.floor(s/60)%60,ss=s%60;
 return (h>0?h+':'+String(m).padStart(2,'0'):String(m))+':'+String(ss).padStart(2,'0');};
const state=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo'),b=document.getElementById('lpSeekBar');
 return {t:v.currentTime,vt:b.getAttribute('aria-valuetext'),
  bubble:document.getElementById('lpThumbT').textContent,bubbleHidden:document.getElementById('lpThumb').hidden};});
await p.setViewportSize({width:390,height:844});
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(1600);
await p.evaluate(()=>document.getElementById('lpSeekBar').focus());
await p.waitForTimeout(250);
for (const key of ['End','Home','PageDown']) {
  await p.keyboard.press(key);
  await p.waitForTimeout(650);
  const s=await state();
  const want=lfmt(s.t);
  assert.equal(s.bubbleHidden,false,key+': the bubble stays up while the bar has focus');
  assert.equal(s.vt.split(' / ')[0],want,key+': the slider reports the new position ('+s.vt+')');
  assert.equal(s.bubble,want,key+': and the bubble shows the same time the playhead moved to, not a stale one (bubble "'+s.bubble+'", playhead '+want+')');
}
assert.equal(errors.length,0,'no console errors: '+errors.join(' | '));
console.log('PASS the seek bubble follows End, Home and PageDown instead of freezing at the focus time');
process.exit(0);});
