const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const probe=()=>p.evaluate(()=>{
 const parse=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const a=m[1].split(/[, /]+/).filter(Boolean).map(Number);return {r:a[0],g:a[1],b:a[2],a:a.length>3?a[3]:1};};
 const over=(f,b)=>({r:f.r*f.a+b.r*(1-f.a),g:f.g*f.a+b.g*(1-f.a),b:f.b*f.a+b.b*(1-f.a),a:1});
 const lum=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b);};
 const ratio=(a,b)=>{const l1=lum(a),l2=lum(b);return Math.round(((Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05))*100)/100;};
 const input=document.getElementById('vpPalIn');
 if(!input)return {missing:true};
 const cs=getComputedStyle(input);
 const bgOf=el=>{let acc={r:255,g:255,b:255,a:1};const chain=[];let n=el;while(n&&n.nodeType===1){chain.push(n);n=n.parentElement;}chain.reverse();for(const a of chain){const bc=parse(getComputedStyle(a).backgroundColor);if(bc&&bc.a>0)acc=over(bc,acc);}return acc;};
 const bg=bgOf(input);const ring=parse(cs.outlineColor);
 return {focused:document.activeElement===input,style:cs.outlineStyle,width:parseFloat(cs.outlineWidth)||0,
  offset:parseFloat(cs.outlineOffset)||0,ring:cs.outlineColor,
  ratio:cs.outlineStyle==='none'?0:ratio(over(ring,bg),bg),
  theme:document.documentElement.getAttribute('data-theme')};
});
for(const theme of ['light','dark']){
 await p.evaluate(t=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.theme=t;localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));},theme);
 await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(250);
 await p.keyboard.press('Control+k');
 await p.waitForSelector('#vpPal[open]',{timeout:5000});
 await p.waitForTimeout(250);
 const r=await probe();
 assert.ok(!r.missing,'Ctrl+K opens the search palette');
 assert.ok(r.focused,'the palette puts the cursor in its search box');
 assert.notEqual(r.style,'none','the search box shows a keyboard focus ring in the '+theme+' theme (outline style is '+r.style+')');
 assert.ok(r.width>=2,'the focus ring is thick enough to see ('+r.width+'px)');
 assert.ok(r.ratio>=3,'the focus ring stands out from the search box ('+r.ratio+':1 in the '+theme+' theme)');
 assert.ok(r.offset<=0,'the ring is drawn inside the box so the card\u2019s overflow:hidden cannot clip it ('+r.offset+'px)');
 await p.keyboard.press('Escape');
 await p.waitForTimeout(200);
}
assert.deepEqual(errors,[]);
console.log('PASS the search palette search box shows a focus ring in both themes');
});
