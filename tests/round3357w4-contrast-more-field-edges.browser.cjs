const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const lum=c=>{const v=c.map(x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2];};
const ratio=(a,b)=>{const L1=lum(a),L2=lum(b);return (Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);};
const over=(fg,bg)=>{const a=fg[3]===undefined?1:fg[3];return [0,1,2].map(i=>Math.round(fg[i]*a+bg[i]*(1-a)));};
// Every field the page shows: how easy is it to see where the box starts? A text field has to be
// identifiable either by its edge or by its fill against the surface behind it (WCAG 1.4.11).
const fields=()=>p.evaluate(()=>{
 const num=s=>{const m=String(s).match(/[\d.]+/g);return m?m.slice(0,4).map(Number):null;};
 const solidBg=e=>{let n=e;while(n){const c=num(getComputedStyle(n).backgroundColor);if(c&&c.length>=3&&(c.length<4||c[3]>0.9))return c.slice(0,3);n=n.parentElement;}return [255,255,255];};
 const out=[];
 for(const e of document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]),select,textarea')){
  const b=e.getBoundingClientRect(); if(b.width<20||b.height<10)continue;
  if(e.offsetParent===null)continue;
  const s=getComputedStyle(e); if(s.visibility==='hidden'||+s.opacity===0)continue;
  const edge=num(s.borderTopColor); const w=parseFloat(s.borderTopWidth);
  if(!edge||!(w>0))continue;
  out.push({id:e.id||String(e.className).split(' ')[0]||e.tagName,border:edge,fill:solidBg(e),behind:solidBg(e.parentElement||document.body)});
 }
 const seen=new Set();
 return out.filter(o=>{const k=o.id+o.border.join()+o.fill.join()+o.behind.join();if(seen.has(k))return false;seen.add(k);return true;});
});
const scored=rows=>rows.map(r=>{
 const painted=over(r.border,r.fill);
 const byBorder=Math.max(ratio(painted,r.fill),ratio(painted,r.behind));
 const byFill=ratio(r.fill,r.behind);
 return {id:r.id,cr:+Math.max(byBorder,byFill).toFixed(2)};
});
// The field edges are painted with a colour transition, so the resting state is what is measured.
const freeze=async()=>{await p.evaluate(()=>{
 if(document.getElementById('freeze-edges3357'))return;
 const st=document.createElement('style');st.id='freeze-edges3357';
 st.textContent='*,*::before,*::after{transition:none !important;animation:none !important}';
 document.head.appendChild(st);});await p.waitForTimeout(350);};
const check=async(tag,theme,min)=>{
 if(theme)await p.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);
 await p.waitForTimeout(300);await freeze();
 const rows=scored(await fields());
 assert.ok(rows.length>50,'found the page fields ('+rows.length+' checked, '+tag+')');
 const low=rows.filter(r=>r.cr<min).sort((a,b)=>a.cr-b.cr);
 assert.deepEqual(low.slice(0,5).map(r=>r.id+' '+r.cr.toFixed(2)+':1'),[],'every field edge can be seen at '+min+':1 with the stronger-contrast setting in '+tag);
 return rows;
};
await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(400);
const plainSoft=scored(await fields()).map(r=>r.cr).sort((a,b)=>a-b)[0];
await p.emulateMedia({contrast:'more'});
const light=await check('the light theme',null,3);
const dark=await check('the dark theme','dark',3);
await p.emulateMedia({contrast:'no-preference'});
await p.evaluate(()=>document.documentElement.removeAttribute('data-theme'));
await p.waitForTimeout(400);
const plainAgain=scored(await fields()).map(r=>r.cr).sort((a,b)=>a-b)[0];
// The stronger setting is what lifts the edges; the everyday glass look is left alone.
assert.ok(plainSoft<3,'without the setting the glass fields keep their soft edges ('+plainSoft.toFixed(2)+':1)');
assert.ok(plainAgain<3,'and they are still soft after the setting is switched back off ('+plainAgain.toFixed(2)+':1)');
assert.ok(light.filter(r=>r.cr>=3).length>40,'the stronger setting lifts the edges ('+light.filter(r=>r.cr>=3).length+' of '+light.length+' clear in light)');
assert.deepEqual(errors,[]);
console.log('PASS stronger-contrast fields have visible edges ('+light.length+' fields light, '+dark.length+' dark, softest now '+light.map(r=>r.cr).sort((a,b)=>a-b)[0].toFixed(2)+':1)');
});
