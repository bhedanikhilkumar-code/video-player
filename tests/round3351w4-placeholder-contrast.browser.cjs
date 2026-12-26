const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const lum=c=>{const v=c.map(x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)});return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2];};
const ratio=(a,b)=>{const L1=lum(a),L2=lum(b);return (Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);};
// Chrome reports color-mix() results as color(srgb r g b / a) with 0..1 channels, and plain
// colours as rgb()/rgba() with 0..255 ones; read both so the composite is right.
const parse=s=>{const t=String(s);const m=t.match(/-?[\d.]+(?:e-?\d+)?/g);if(!m)return null;
 const n=m.map(Number);
 if(/^color\(/.test(t)){const a=n.length>3?n[3]:1;return [n[0]*255,n[1]*255,n[2]*255,a];}
 return n.slice(0,4);};
const sample=()=>p.evaluate(()=>{
 const bgOf=e=>{let n=e;while(n){const s=getComputedStyle(n);const c=(String(s.backgroundColor).match(/[\d.]+/g)||[]).map(Number);
   if(c.length>=3&&(c.length<4||c[3]>0.9))return c.slice(0,3);n=n.parentElement;}return [255,255,255];};
 const out=[];
 for(const e of document.querySelectorAll('input,textarea')){
  if(!e.placeholder)continue;
  const b=e.getBoundingClientRect(); if(b.width<40||b.height<16)continue;
  const s=getComputedStyle(e); if(s.visibility==='hidden'||s.display==='none'||+s.opacity===0)continue;
  const ph=getComputedStyle(e,'::placeholder');
  out.push({id:e.id||e.className||e.tagName,ph:e.placeholder.slice(0,24),
   color:ph.color,opacity:ph.opacity,ink:s.color,bg:bgOf(e)});
 }
 return out;});
const composite=(fg,bg)=>{const c=parse(fg);const a=c.length>3?c[3]:1;return [0,1,2].map(i=>c[i]*a+bg[i]*(1-a));};
const themes=[['light',null],['dark','dark'],['oled','dark oled']];
for(const [tag,val] of themes){
 await p.evaluate(v=>{const h=document.documentElement;h.removeAttribute('data-theme');h.classList.remove('oled');
   if(v){const [t,c]=v.split(' ');h.setAttribute('data-theme',t);if(c)h.classList.add(c);}
   // chips fade their background over .25s, so a theme flip leaves a half-painted colour behind
   // for a moment; freeze transitions so every reading is the settled theme, not a blend.
   let st=document.getElementById('w4NoFade');if(!st){st=document.createElement('style');st.id='w4NoFade';
    st.textContent='*,*::before,*::after{transition:none!important;animation:none!important}';document.head.appendChild(st);}},val);
 await p.waitForTimeout(500);
 const rows=await sample();
 assert.ok(rows.length>=5,'found the inputs with placeholders in '+tag+' ('+rows.length+')');
 const bad=[],flat=[];
 for(const r of rows){
  const a=(parse(r.color)[3]??1)*parseFloat(r.opacity||'1');
  const fg=composite('rgba('+parse(r.color).slice(0,3).join(',')+','+a+')',r.bg);
  const cr=ratio(fg,r.bg);
  if(cr<4.5) bad.push(r.id+' "'+r.ph+'" '+cr.toFixed(2)+':1');
  // the hint has to stay distinguishable from text someone actually typed
  if(ratio(fg,r.bg)>=ratio(parse(r.ink).slice(0,3),r.bg)-0.001) flat.push(r.id+' "'+r.ph+'"');
 }
 assert.deepEqual(bad,[],'every placeholder clears 4.5:1 in '+tag+': '+bad.join(', '));
 assert.deepEqual(flat,[],'and still reads as a hint rather than typed text in '+tag+': '+flat.join(', '));
}
await p.evaluate(()=>{const h=document.documentElement;h.removeAttribute('data-theme');h.classList.remove('oled');});
assert.deepEqual(errors,[]);
console.log('PASS placeholders are legible in every theme');
});
