const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const open=async()=>{await p.evaluate(()=>{const c=document.getElementById('actCalCard');if(c){c.open=true;c.dispatchEvent(new Event('toggle'));}});await p.waitForTimeout(250);};
const read=()=>p.evaluate(()=>{
 const parse=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const a=m[1].split(/[, /]+/).filter(Boolean).map(Number);return {r:a[0],g:a[1],b:a[2],a:a.length>3?a[3]:1};};
 const over=(f,b)=>({r:f.r*f.a+b.r*(1-f.a),g:f.g*f.a+b.g*(1-f.a),b:f.b*f.a+b.b*(1-f.a),a:1});
 const bgOf=el=>{let acc={r:255,g:255,b:255,a:1};const chain=[];let n=el;while(n&&n.nodeType===1){chain.push(n);n=n.parentElement;}chain.reverse();for(const a of chain){const bc=parse(getComputedStyle(a).backgroundColor);if(bc&&bc.a>0)acc=over(bc,acc);}return 'rgb('+[acc.r,acc.g,acc.b].map(v=>Math.round(v)).join(',')+')';};
 const legend=document.querySelector('#actCalCard .ac-legend');
 const sw=legend?[...legend.querySelectorAll('.ac-d')]:[];
 const days=[...document.querySelectorAll('#acGrid .ac-d')];
 const shade=i=>{days.forEach(d=>d.dataset.l=String(i));return bgOf(days[0]);};
 const out={legend:!!legend,swatches:sw.length,swatchShades:[],cellShades:[],boxes:sw.map(s=>{const r=s.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)];}),
  tags:sw.map(s=>s.tagName),tabbable:sw.filter(s=>s.tabIndex>=0).length,
  less:(document.getElementById('acLess')||{}).textContent||'',more:(document.getElementById('acMore')||{}).textContent||''};
 sw.forEach(s=>out.swatchShades.push(bgOf(s)));
 for(let i=0;i<4;i++)out.cellShades.push(shade(i));
 return out;
});
await open();
let r=await read();
assert.ok(r.legend,'the calendar has a legend for its four shades');
assert.equal(r.swatches,4,'the legend shows one swatch per shade ('+r.swatches+')');
r.boxes.forEach((b,i)=>assert.ok(b[0]>=12&&b[0]<=20&&b[1]>=12&&b[1]<=20,'legend swatch '+(i+1)+' is a small chip, not a day cell ('+b.join('x')+')'));
r.swatchShades.forEach((s,i)=>assert.equal(s,r.cellShades[i],'light theme: legend swatch '+(i+1)+' is painted the same as a day at that shade ('+s+' vs '+r.cellShades[i]+')'));
assert.equal(r.tabbable,0,'the legend swatches add no Tab stops ('+r.tags.join(',')+')');
assert.equal(r.less,'Less','the legend labels the low end');
assert.equal(r.more,'More','the legend labels the high end');
await p.evaluate(()=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.theme='dark';localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));});
await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(300);
await open();
const d=await read();
d.swatchShades.forEach((s,i)=>assert.equal(s,d.cellShades[i],'dark theme: legend swatch '+(i+1)+' matches the day shade ('+s+' vs '+d.cellShades[i]+')'));
await p.evaluate(()=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.lang='hi';localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));});
await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(300);
await open();
const h=await read();
assert.ok(/कम/.test(h.less),'in Hindi the low end reads कम ('+h.less+')');
assert.ok(/ज़्यादा|ज्यादा/.test(h.more),'in Hindi the high end reads ज़्यादा ('+h.more+')');
assert.deepEqual(errors,[]);
console.log('PASS legend: 4 swatches match the day shades in light and dark, '+h.less+'/'+h.more+' in Hindi, no Tab stops');
});
