const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.waitForTimeout(900);
// One unrelated text change used to re-measure every select on the page.
const probe=await p.evaluate(async()=>{
 const st={gcs:0,mtext:0,selects:document.querySelectorAll('select').length};
 const g=window.getComputedStyle;window.getComputedStyle=function(...a){st.gcs++;return g.apply(this,a);};
 const mt=CanvasRenderingContext2D.prototype.measureText;CanvasRenderingContext2D.prototype.measureText=function(...a){st.mtext++;return mt.apply(this,a);};
 const d=document.createElement('div');d.id='perfProbe5540';d.textContent='status tick';document.body.appendChild(d);
 await new Promise(r=>setTimeout(r,900));
 window.getComputedStyle=g;CanvasRenderingContext2D.prototype.measureText=mt;d.remove();
 return st;
});
assert.ok(probe.selects>=40,'the page really does carry a lot of selects ('+probe.selects+')');
assert.ok(probe.gcs<40,'an unrelated text change must not re-measure every select (getComputedStyle calls: '+probe.gcs+', selects on the page: '+probe.selects+')');
assert.ok(probe.mtext<40,'an unrelated text change must not re-measure every select (measureText calls: '+probe.mtext+')');
// A select that really appears is still measured and given its min-width.
const added=await p.evaluate(async()=>{
 const s=document.createElement('select');s.id='refitProbe5540';
 const o=document.createElement('option');o.textContent='A very long playlist name that needs room to show';s.appendChild(o);
 document.body.appendChild(s);
 await new Promise(r=>setTimeout(r,700));
 const w=s.style.minWidth;s.remove();return w;
});
assert.ok(/^\d+px$/.test(added),'a newly added select is still measured and given a min-width (got '+JSON.stringify(added)+')');
// And changing a select's own options re-fits it.
const changed=await p.evaluate(async()=>{
 const s=document.createElement('select');s.id='refitProbe5540b';
 const o=document.createElement('option');o.textContent='short';s.appendChild(o);
 document.body.appendChild(s);
 await new Promise(r=>setTimeout(r,700));
 const first=s.style.minWidth;
 s.options[0].textContent='a much longer option label than before';
 await new Promise(r=>setTimeout(r,700));
 const second=s.style.minWidth;s.remove();return {first,second};
});
assert.ok(parseInt(changed.second,10)>parseInt(changed.first,10),'changing a select option re-fits that select ('+JSON.stringify(changed)+')');
assert.deepEqual(errors,[]);
console.log('PASS an unrelated DOM change no longer re-measures every select, and a select that changes still is');
});
