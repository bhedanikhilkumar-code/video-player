const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3447: in forced-colors mode (Windows high contrast) the browser paints author colours as Canvas,
// so the local seek bar's played portion came out the same white as its track and the only thing showing
// where playback had reached vanished. The volume HUD's level bar already uses the system Highlight colour
// there; the seek bar did not.
await p.emulateMedia({forcedColors:'active'});
await p.setViewportSize({width:390,height:844});
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(1700);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');try{v.currentTime=v.duration*0.6}catch(e){}
 v.dispatchEvent(new Event('timeupdate'));});
await p.waitForTimeout(500);
const d=await p.evaluate(()=>{
 const f=document.getElementById('lpSeekFill'),bar=document.getElementById('lpSeekBar');
 const cs=getComputedStyle(f),bs=getComputedStyle(bar);
 return {forced:matchMedia('(forced-colors: active)').matches,
  fill:cs.backgroundColor,track:bs.backgroundColor,w:Math.round(f.getBoundingClientRect().width),
  borderW:bs.borderTopWidth,borderStyle:bs.borderTopStyle,borderCol:bs.borderTopColor};});
assert.equal(d.forced,true,'the browser reports forced colors');
assert.ok(d.w>50,'the played portion is painted ('+d.w+'px wide)');
assert.notEqual(d.fill,d.track,'the played portion is a different colour from its track in forced colors (fill '+d.fill+', track '+d.track+')');
assert.ok(parseFloat(d.borderW)>=1&&d.borderStyle==='solid','the bar keeps a visible edge in forced colors ('+d.borderW+' '+d.borderStyle+')');
assert.equal(errors.length,0,'no console errors: '+errors.join(' | '));
console.log('PASS in forced colors the played portion is '+d.fill+' against a '+d.track+' track with a '+d.borderW+' edge');
process.exit(0);});
