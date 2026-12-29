const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const read=async theme=>{await p.evaluate(t=>{document.documentElement.setAttribute('data-theme',t);},theme);await p.waitForTimeout(150);
 return p.evaluate(()=>{const el=document.querySelector('#wpDays .wp-d.now label');if(!el)return {missing:true};
  const lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*r+0.7152*g+0.0722*b};
  let bg=null,n=el;while(n&&!bg){const m=getComputedStyle(n).backgroundColor.match(/[\d.]+/g);if(m&&(m.length<4||Number(m[3])>0.5))bg=m.slice(0,3).map(Number);n=n.parentElement;}
  const fg=getComputedStyle(el).color.match(/[\d.]+/g).slice(0,3).map(Number),b2=bg||[255,255,255];
  const L1=lum(fg),L2=lum(b2);return {ratio:(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05),fg:fg.join(','),bg:b2.join(',')};});};
const light=await read('light');
assert.ok(!light.missing,'the week plan day labels exist');
assert.ok(light.ratio>=4.5,'the highlighted day label reads at 4.5:1 or more on the light theme (was 4.13, now '+light.ratio.toFixed(2)+')');
const dark=await read('dark');
assert.ok(dark.ratio>=4.5,'the highlighted day label reads at 4.5:1 or more on the dark theme (was 4.04, now '+dark.ratio.toFixed(2)+')');
await p.evaluate(()=>document.documentElement.setAttribute('data-theme','light'));
assert.deepEqual(errors,[]);console.log('PASS the highlighted week-plan day label meets 4.5:1 in both themes');});
