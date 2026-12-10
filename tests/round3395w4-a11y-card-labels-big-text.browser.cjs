const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3395: every checkbox row in the Accessibility card - the panel that hosts the Larger text
// switch itself - stayed at 13px with the setting on, so the person who needs bigger text could not
// read the list of accessibility options. The rows follow the setting now (16px), the section opens
// from its own toggle, and nothing clips or spills out of the card at 320px or 390px.
const openHelp=async(w)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(300);
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1200);
 await p.evaluate(()=>{const b=document.querySelector('#help [aria-expanded="false"]');if(b)b.click();});
 await p.waitForTimeout(600);
};
const read=async(big)=>{
 await p.evaluate(b=>document.documentElement.classList.toggle('big-text',b),big);
 await p.waitForTimeout(500);
 return p.evaluate(()=>{
  const card=document.getElementById('a11yH').closest('.help-card');
  const cr=card.getBoundingClientRect();
  const rows=[...card.querySelectorAll('.dl-chk')].map(l=>{
   const sp=l.querySelector('span');
   const sr=sp.getBoundingClientRect();
   return {id:sp.id,fs:+parseFloat(getComputedStyle(sp).fontSize).toFixed(1),
    line:+sr.height.toFixed(1),clip:sp.scrollWidth>sp.clientWidth+1,
    out:sr.right>cr.right+1.5,h:+l.getBoundingClientRect().height.toFixed(0)};
  });
  return {rows,docOver:document.documentElement.scrollWidth-window.innerWidth};
 });
};
for(const w of [390,320]){
 await openHelp(w);
 const off=await read(false),on=await read(true);
 assert.ok(off.rows.length>=9,'the accessibility card lists its options at '+w+'px ('+off.rows.length+' rows)');
 assert.equal(on.rows.length,off.rows.length,'the same rows stay rendered at '+w+'px');
 off.rows.forEach((o,i)=>{
  const n=on.rows[i];
  assert.equal(o.fs,13,'the option label starts at 13px at '+w+'px ('+o.id+' '+o.fs+'px)');
  assert.ok(n.fs>=15.5,'the option label follows Larger text at '+w+'px ('+o.id+' '+o.fs+' -> '+n.fs+'px)');
  assert.ok(n.line>o.line,'the label line box grows at '+w+'px ('+o.id+' '+o.line+' -> '+n.line+'px)');
  assert.equal(n.clip,false,'the label is not clipped at '+w+'px ('+o.id+')');
  assert.equal(n.out,false,'the label stays inside the card at '+w+'px ('+o.id+')');
  assert.ok(n.h>=44,'the row keeps a 44px target at '+w+'px ('+o.id+' '+n.h+'px)');
 });
 assert.equal(on.docOver,0,'the page stays screen-wide at '+w+'px');
}
await p.evaluate(()=>document.documentElement.classList.remove('big-text'));
assert.deepEqual(errors,[]);
console.log('PASS every Accessibility card option follows Larger text (13 -> 16px) with 44px rows at 320 and 390');
});
