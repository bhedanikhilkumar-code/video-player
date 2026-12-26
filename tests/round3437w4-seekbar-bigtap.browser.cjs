const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3437: under "Big tap" every slider in the local card grows from 38px to 80px, but the seek bar - the
// control that card exists for - stayed an 8px strip, so the mode that is meant to make things easy to hit
// left the hardest one alone. It keeps its thin look at normal size and gets a real target in big tap.
// Round 8443 (worker 4): the target is no longer a mode. The bar is 24px tall at normal size as well, because the
// pointerdown that seeks is on the bar itself and 24x24 is the WCAG 2.5.8 floor for everybody; the painted track is
// still the same 8px strip in the middle. Big tap still grows the sliders beside it, and this file still proves it.
await p.setViewportSize({width:390,height:844});
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(1800);
const m=()=>p.evaluate(()=>{
 const bar=document.getElementById('lpSeekBar'), gain=document.getElementById('lpGain');
 const rb=bar.getBoundingClientRect();
 return {barH:Math.round(rb.height),barW:Math.round(rb.width),
  gainH:Math.round(gain.getBoundingClientRect().height),
  on:document.documentElement.classList.contains('big-tap')};});
const off=await m();
assert.equal(off.on,false,'Big tap starts off');
assert.equal(off.barH,24,'the bar is a real target at normal size too, not only under Big tap ('+off.barH+'px)');
const tap=await p.$('#a11yTap');
assert.ok(tap,'the Big tap toggle is in the page');
await tap.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(900);
const on=await m();
assert.equal(on.on,true,'Big tap is on');
assert.ok(on.gainH>=60,'the sliders beside it grew ('+on.gainH+'px)');
assert.ok(on.barH>=24,'the seek bar has a real target too ('+on.barH+'px)');
assert.equal(on.barW,off.barW,'the bar is the same width, so it seeks the same way ('+off.barW+' -> '+on.barW+')');
// the extra height is really hittable, not just a taller painted box
await p.evaluate(()=>document.getElementById('lpSeekWrap').scrollIntoView({block:'center'}));
await p.waitForTimeout(600);
const hit=await p.evaluate(()=>{
 const b=document.getElementById('lpSeekBar').getBoundingClientRect();
 const top=document.elementFromPoint(b.x+b.width/2,b.y+3);
 const mid=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
 return {top:top?(top.id||top.tagName):null,mid:mid?(mid.id||mid.tagName):null,
  y:b.y,x:b.x,w:b.width,h:b.height};});
assert.equal(hit.top,'lpSeekBar','the top edge of the taller bar is part of the target ('+hit.top+')');
assert.equal(hit.mid,'lpSeekBar','the middle is part of the target ('+hit.mid+')');
// and a tap near that edge really seeks
await p.mouse.click(hit.x+hit.w*0.5,hit.y+3);
await p.waitForTimeout(700);
const t=await p.evaluate(()=>+document.getElementById('lpVideo').currentTime.toFixed(2));
assert.ok(t>9&&t<16,'a tap near the top edge seeks to the middle of the file ('+t+'s of 25s)');
assert.deepEqual(errors,[]);
console.log('PASS the seek bar is '+off.barH+'px at normal size and '+on.barH+'px under Big tap, its edges are hittable, and a tap there seeks ('+t+'s)');
});
