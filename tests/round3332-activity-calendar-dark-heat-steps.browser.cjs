const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.theme='dark';localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));});
await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(300);
await p.evaluate(()=>{const c=document.getElementById('actCalCard');if(c){c.open=true;c.dispatchEvent(new Event('toggle'));}});
await p.waitForTimeout(300);
const measure=()=>p.evaluate(()=>{
 const days=[...document.querySelectorAll('#acGrid .ac-d')];
 days[0].dataset.l='0';days[1].dataset.l='1';days[2].dataset.l='2';days[3].dataset.l='3';
 const parse=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const a=m[1].split(/[, /]+/).filter(Boolean).map(Number);return {r:a[0],g:a[1],b:a[2],a:a.length>3?a[3]:1};};
 const over=(f,b)=>({r:f.r*f.a+b.r*(1-f.a),g:f.g*f.a+b.g*(1-f.a),b:f.b*f.a+b.b*(1-f.a),a:1});
 const lum=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b);};
 const ratio=(a,b)=>{const l1=lum(a),l2=lum(b);return Math.round(((Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05))*100)/100;};
 let card={r:255,g:255,b:255,a:1};
 (function(){const chain=[];let n=days[0];while(n&&n.nodeType===1){chain.push(n);n=n.parentElement;}chain.reverse();for(const a of chain){const bc=parse(getComputedStyle(a).backgroundColor);if(bc&&bc.a>0)card=over(bc,card);}})();
 const cell=i=>{const cs=getComputedStyle(days[i]);let c=card;const bc=parse(cs.backgroundColor);if(bc&&bc.a>0)c=over(bc,card);return {c,cs};};
 const [z,one,two,three]=[cell(0),cell(1),cell(2),cell(3)];
 const txt=x=>ratio(over(parse(x.cs.color),x.c),x.c);
 return {theme:document.documentElement.getAttribute('data-theme'),
  steps:[ratio(z.c,one.c),ratio(one.c,two.c),ratio(two.c,three.c)],
  text:[txt(one),txt(two),txt(three)]};
});
const check=(r,where)=>{
 r.steps.forEach((s,i)=>assert.ok(s>=1.35,'in the dark theme'+(where?' with OS increase-contrast on':'')+', shade '+(i+1)+' stands apart from shade '+i+' ('+s+':1, steps '+r.steps.join('/')+')'));
 r.text.forEach((t,i)=>assert.ok(t>=4.5,'the day number on dark shade '+(i+1)+' is readable'+(where?' with OS increase-contrast on':'')+' ('+t+':1, texts '+r.text.join('/')+')'));
};
const plain=await measure();
assert.equal(plain.theme,'dark','the page is in the dark theme ('+JSON.stringify(plain)+')');
check(plain,false);
await p.emulateMedia({contrast:'more'});
await p.waitForTimeout(250);
const osMore=await measure();
check(osMore,true);
await p.emulateMedia({contrast:'no-preference'});
assert.deepEqual(errors,[]);
console.log('PASS dark heat steps '+plain.steps.join('/')+' with numbers '+plain.text.join('/')+'; OS contrast steps '+osMore.steps.join('/')+' numbers '+osMore.text.join('/'));
});
