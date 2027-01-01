// Round 6062 fix (w2): the sheet's Close button was white on the app's teal, #ffffff on #3a8a77,
// a contrast ratio of 4.13 where 4.5 is the minimum for text this size. The one control that gets a
// reader out of a modal was the one hardest to read. It keeps the teal, one shade darker.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const ratio=()=>p.evaluate(()=>{
  const cs=getComputedStyle(document.getElementById('scHelpClose'));
  const rgb=s=>(s.match(/\d+(\.\d+)?/g)||[0,0,0]).slice(0,3).map(Number);
  const lum=c=>{const v=c.map(x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4);});return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2];};
  const a=lum(rgb(cs.color)),b=lum(rgb(cs.backgroundColor));
  const hi=Math.max(a,b),lo=Math.min(a,b);
  return {fg:cs.color,bg:cs.backgroundColor,ratio:Math.round(((hi+0.05)/(lo+0.05))*100)/100};
});
await p.keyboard.press('?');
await p.waitForSelector('#scHelpOverlay',{timeout:8000});
await p.waitForTimeout(300);
const light=await ratio();
assert.ok(light.ratio>=4.5,'the Close button reads at 4.5:1 or better in the light theme, got '+light.ratio+' ('+light.fg+' on '+light.bg+')');
await p.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'));
await p.waitForTimeout(250);
const dark=await ratio();
assert.ok(dark.ratio>=4.5,'and in the dark theme, got '+dark.ratio+' ('+dark.fg+' on '+dark.bg+')');
assert.deepEqual(errors,[]);console.log('PASS the sheet Close button passes contrast in both themes ('+light.ratio+' light, '+dark.ratio+' dark)');});
