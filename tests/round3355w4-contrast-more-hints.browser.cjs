const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const lum=c=>{const v=c.map(x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2];};
const ratio=(a,b)=>{const L1=lum(a),L2=lum(b);return (Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);};
const parse=s=>{const m=String(s).match(/[\d.]+/g);return m?m.slice(0,4).map(Number):null;};
const hints=()=>p.evaluate(()=>{
 const bgOf=e=>{let n=e;while(n){const s=getComputedStyle(n);const c=(String(s.backgroundColor).match(/[\d.]+/g)||[]).map(Number);
  if(c.length>=3&&(c.length<4||c[3]>0.9))return c.slice(0,3);n=n.parentElement;}return [255,255,255];};
 const out=[];
 for(const e of document.querySelectorAll('.hint')){
  const b=e.getBoundingClientRect(); if(b.width<20||b.height<6)continue;
  const s=getComputedStyle(e); if(s.visibility==='hidden'||s.display==='none'||+s.opacity===0)continue;
  const t=(e.textContent||'').trim(); if(t.length<3)continue;
  const fg=(String(s.color).match(/[\d.]+/g)||[]).map(Number); if(fg.length<3)continue;
  out.push({fg:fg.slice(0,3),bg:bgOf(e),text:t.slice(0,24)});
 }
 return out;});
const worstOf=rows=>rows.map(r=>({...r,cr:ratio(r.fg,r.bg)})).sort((a,b)=>a.cr-b.cr);
const check=async(tag,theme,min)=>{
 if(theme) await p.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);
 await p.waitForTimeout(300);
 const rows=worstOf(await hints());
 assert.ok(rows.length>20,'found the hint text on the page ('+rows.length+')');
 const low=rows.filter(r=>r.cr<min);
 assert.deepEqual(low.slice(0,6).map(r=>r.text+' '+r.cr.toFixed(2)+':1'),[],'every hint clears '+min+':1 with the stronger-contrast setting in '+tag+' (worst '+(rows[0]?rows[0].cr.toFixed(2):'n/a')+':1)');
 return rows;
};
await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(400);
await p.emulateMedia({contrast:'more'});
const light=await check('the light theme',null,9);
await check('the dark theme','dark',10);
await p.emulateMedia({contrast:'no-preference'});
await p.evaluate(()=>document.documentElement.removeAttribute('data-theme'));
await p.waitForTimeout(300);
const normal=worstOf(await hints());
const nw=normal[0]?normal[0].cr:99;
assert.ok(nw<9,'without the setting the muted text keeps its normal strength ('+nw.toFixed(2)+':1)');
assert.ok(nw>4.5,'and it is still legible ('+nw.toFixed(2)+':1)');
assert.deepEqual(errors,[]);
console.log('PASS stronger-contrast setting strengthens the hint text ('+light.length+' hints checked)');
});
