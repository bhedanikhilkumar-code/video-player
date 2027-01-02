const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.theme='dark';localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));});
await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(300);
await p.evaluate(()=>{const c=document.getElementById('actCalCard');if(c){c.open=true;c.dispatchEvent(new Event('toggle'));}});
await p.waitForTimeout(300);
const r=await p.evaluate(()=>{
 const days=[...document.querySelectorAll('#acGrid .ac-d')];
 days[0].dataset.l='0';days[1].dataset.l='1';days[2].dataset.l='2';days[3].dataset.l='3';
 const parse=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const a=m[1].split(/[, /]+/).filter(Boolean).map(Number);return {r:a[0],g:a[1],b:a[2],a:a.length>3?a[3]:1};};
 const over=(f,b)=>({r:f.r*f.a+b.r*(1-f.a),g:f.g*f.a+b.g*(1-f.a),b:f.b*f.a+b.b*(1-f.a),a:1});
 const lum=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b);};
 const ratio=(a,b)=>{const l1=lum(a),l2=lum(b);return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);};
 let card={r:255,g:255,b:255,a:1};
 (function(){const chain=[];let n=days[0];while(n&&n.nodeType===1){chain.push(n);n=n.parentElement;}chain.reverse();for(const a of chain){const bc=parse(getComputedStyle(a).backgroundColor);if(bc&&bc.a>0)card=over(bc,card);}})();
 const cell=i=>{const cs=getComputedStyle(days[i]);let c=card;const bc=parse(cs.backgroundColor);if(bc&&bc.a>0)c=over(bc,card);return {c,cs};};
 const zero=cell(0).c, one=cell(1).c;
 const l1=cell(1);const textRatio=ratio(over(parse(l1.cs.color),l1.c),l1.c);
 return {dark:document.documentElement.getAttribute('data-theme'),step:Math.round(ratio(zero,one)*100)/100,textRatio:Math.round(textRatio*100)/100};
});
assert.equal(r.dark,'dark','the page is in the dark theme ('+JSON.stringify(r)+')');
assert.ok(r.step>=1.35,'a day you watched a little is visibly different from a day you did not watch in the dark theme (the two shades are only '+r.step+':1 apart)');
assert.ok(r.textRatio>=4.5,'the day number on that shade is still readable ('+r.textRatio+':1)');
assert.deepEqual(errors,[]);
console.log('PASS dark-theme first shade is '+r.step+':1 away from an empty day and its number is '+r.textRatio+':1');
});
