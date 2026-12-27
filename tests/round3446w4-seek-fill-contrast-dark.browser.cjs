const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3446: in the dark theme the played portion of the local seek bar sat at 2.93:1 against its own
// track, under the 3:1 that a state indicator needs. The fill is the only thing that shows where
// playback is on the bar, so it has to clear that floor in every theme.
await p.setViewportSize({width:390,height:844});
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(1600);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');try{v.currentTime=v.duration*0.5}catch(e){}
 v.dispatchEvent(new Event('timeupdate'));});
await p.waitForTimeout(400);
const measure=()=>p.evaluate(()=>{
 const parse=s=>s.match(/[\d.]+/g).map(Number).slice(0,3);
 const lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*r+0.7152*g+0.0722*b;};
 const f=document.getElementById('lpSeekFill'),bar=document.getElementById('lpSeekBar');
 const fg=parse(getComputedStyle(f).backgroundColor),bg=parse(getComputedStyle(bar).backgroundColor);
 const a=lum(fg),b=lum(bg);
 return {ratio:+(((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)).toFixed(2)),
  fill:getComputedStyle(f).backgroundColor,track:getComputedStyle(bar).backgroundColor,
  w:Math.round(f.getBoundingClientRect().width),h:Math.round(f.getBoundingClientRect().height)};});
const setTheme=t=>p.evaluate(th=>{document.documentElement.setAttribute('data-theme',th);},t);
const cases=[['dark',3],['light',3],['oled',3],['dark+hc',4.5],['light+hc',4.5]];
for (const [name,need] of cases) {
  if (name.startsWith('dark')||name.startsWith('oled')) await setTheme('dark'); else await setTheme('light');
  await p.evaluate(hc=>{document.documentElement.classList.toggle('oled',false);
   const e=document.getElementById('a11yHc');if(e&&e.checked!==hc)e.click();},name.includes('hc'));
  if (name==='oled') await p.evaluate(()=>document.documentElement.classList.add('oled'));
  await p.waitForTimeout(450);
  const m=await measure();
  assert.ok(m.w>50,'the played portion is painted ('+m.w+'px wide) in '+name);
  assert.ok(m.ratio>=need,name+': the played portion reads against its track at '+m.ratio+':1 (needs '+need+':1, fill '+m.fill+' on '+m.track+')');
}
assert.equal(errors.length,0,'no console errors: '+errors.join(' | '));
console.log('PASS the played portion clears 3:1 in dark, light and OLED and 4.5:1 in high contrast');
process.exit(0);});
