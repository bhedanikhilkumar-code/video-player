const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3442: the local player's played-portion fill collapsed to 0px height (the waveform rule made it
// position:relative with no height), so the seek bar painted the same picture at 10% and at 90% - no visible
// position at all, and nothing in high contrast where the waveform is hidden too.
const seek=async(frac)=>{
 await p.evaluate(f=>{const v=document.getElementById('lpVideo');try{v.currentTime=v.duration*f}catch(e){}
  v.dispatchEvent(new Event('timeupdate'));},frac);
 await p.waitForTimeout(450);
 return p.evaluate(()=>{const f=document.getElementById('lpSeekFill'),b=document.getElementById('lpSeekBar');
  const fr=f.getBoundingClientRect(),br=b.getBoundingClientRect();
  return {fillW:Math.round(fr.width),fillH:Math.round(fr.height),barH:Math.round(br.height),
   now:b.getAttribute('aria-valuenow')};});
};
await p.setViewportSize({width:390,height:844});
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(1600);
const ten=await seek(0.1);
assert.ok(ten.fillH>=6,'the played portion has a height to paint ('+ten.fillH+'px of a '+ten.barH+'px bar)');
assert.ok(Math.abs(ten.fillH-ten.barH)<=1,'and it fills the bar ('+ten.fillH+' of '+ten.barH+'px)');
const ninety=await seek(0.9);
assert.ok(ninety.fillW>ten.fillW+100,'the fill grows with playback ('+ten.fillW+'px at 10% to '+ninety.fillW+'px at 90%)');
// it is painted above the waveform rather than under it, and it is a solid colour rather than a clear layer
const paint=await p.evaluate(()=>{const f=document.getElementById('lpSeekFill');const w=document.getElementById('lpWaveCvs287');
 const fs=getComputedStyle(f),ws=getComputedStyle(w);
 return {fillZ:fs.zIndex,waveZ:ws.zIndex,fillBg:fs.backgroundColor,opacity:fs.opacity};});
assert.equal(paint.fillZ,'1','the fill is stacked above the waveform ('+paint.fillZ+' vs '+paint.waveZ+')');
assert.ok(!/rgba\(0, 0, 0, 0\)/.test(paint.fillBg),'and it paints a solid colour ('+paint.fillBg+')');
// high contrast hides the waveform, so the fill has to be distinguishable from the track on its own
await p.evaluate(()=>{document.documentElement.setAttribute('data-theme','dark');
 const e=document.getElementById('a11yHc');if(e&&!e.checked)e.click();});
await p.waitForTimeout(700);
const contrast=await p.evaluate(()=>{
 const parse=s=>{if(/^color\(srgb/i.test(s)){const m=s.match(/[\d.]+/g).map(Number);return m.slice(0,3).map(v=>v*255);}
  const m=s.match(/[\d.]+/g).map(Number);return m.slice(0,3);};
 const lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*r+0.7152*g+0.0722*b;};
 const f=document.getElementById('lpSeekFill'),b=document.getElementById('lpSeekBar');
 const fc=parse(getComputedStyle(f).backgroundColor), bc=parse(getComputedStyle(b).backgroundColor);
 const a=lum(fc), c=lum(bc);
 return {ratio:+(((Math.max(a,c)+0.05)/(Math.min(a,c)+0.05)).toFixed(2)), fill:getComputedStyle(f).backgroundColor, track:getComputedStyle(b).backgroundColor};
});
assert.ok(contrast.ratio>=3,'in high contrast the fill stands out from the track ('+contrast.ratio+':1, '+contrast.fill+' on '+contrast.track+')');
assert.deepEqual(errors,[]);
console.log('PASS The played portion paints again ('+ten.fillW+'px to '+ninety.fillW+'px, '+ten.fillH+'px tall, '+contrast.ratio+':1 against the track in high contrast)');
});
