const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const seen=[];
const measure=()=>p.evaluate(()=>{
 const parse=s=>{const cs=s.match(/color\(srgb ([^)]+)\)/);if(cs){const a=cs[1].split(/[, /]+/).filter(Boolean).map(Number);return {r:a[0]*255,g:a[1]*255,b:a[2]*255,a:a.length>3?a[3]:1};}const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const a=m[1].split(/[, /]+/).filter(Boolean).map(Number);return {r:a[0],g:a[1],b:a[2],a:a.length>3?a[3]:1};};
 const over=(f,b)=>({r:f.r*f.a+b.r*(1-f.a),g:f.g*f.a+b.g*(1-f.a),b:f.b*f.a+b.b*(1-f.a),a:1});
 const lum=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b);};
 const ratio=(a,b)=>{const l1=lum(a),l2=lum(b);return Math.round(((Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05))*100)/100;};
 const bgOf=el=>{let acc={r:255,g:255,b:255,a:1};const chain=[];let n=el;while(n&&n.nodeType===1){chain.push(n);n=n.parentElement;}chain.reverse();for(const a of chain){const bc=parse(getComputedStyle(a).backgroundColor);if(bc&&bc.a>0)acc=over(bc,acc);}return acc;};
 const rows=[...document.querySelectorAll('#vpPalList .vp-pal-item')];
 const act=rows.find(r=>r.classList.contains('is-act'));const plain=rows.find(r=>!r.classList.contains('is-act'));
 if(!act||!plain)return {missing:true,n:rows.length};
 const ab=bgOf(act),pb=bgOf(plain);
 const ring=parse(getComputedStyle(act).boxShadow);
 return {accent:document.documentElement.getAttribute('data-accent')||'teal',theme:document.documentElement.getAttribute('data-theme'),
  text:ratio(over(parse(getComputedStyle(act).color),ab),ab),
  separation:Math.max(ratio(ab,pb),ring?ratio(over(ring,pb),pb):0)};
});
for(const theme of ['light','dark']){
 for(const accent of ['teal','purple','orange','pink']){
  await p.evaluate(([t,a])=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.theme=t;localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));},[theme,accent]);
  await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(200);
  await p.evaluate(a=>{if(a==='teal')document.documentElement.removeAttribute('data-accent');else document.documentElement.setAttribute('data-accent',a);},accent);
  await p.keyboard.press('Control+k');
  await p.waitForSelector('#vpPal[open]');await p.waitForTimeout(250);
  const r=await measure();
  seen.push(r);
  assert.ok(!r.missing,'the palette lists rows to measure ('+JSON.stringify(r)+')');
  assert.ok(r.text>=4.5,'the highlighted result is readable in the '+theme+' theme with the '+accent+' accent ('+r.text+':1)');
  assert.ok(r.separation>=3,'the highlighted result still stands apart from the other rows in the '+theme+' theme with the '+accent+' accent ('+r.separation+':1)');
  await p.keyboard.press('Escape');await p.waitForTimeout(150);
 }
}
assert.deepEqual(errors,[]);
const worstText=Math.min(...seen.map(x=>x.text));const worstSep=Math.min(...seen.map(x=>x.separation));
console.log('PASS the highlighted search result reads at '+worstText+':1 or better and stays '+worstSep+':1 apart from the other rows across both themes and all four accents');
});
