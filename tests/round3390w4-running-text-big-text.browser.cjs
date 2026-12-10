const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3390: three pieces of running text ignored the Larger text setting - the hero greeting line
// (15.2px), the "LISTENING HELP" eyebrow (11px) and the footer line (13px). With the setting on they
// stayed phone-small in the middle of a page that had grown. All three follow it now (18 / 14 / 16px)
// without clipping, spilling out of their row, or pushing the page wider than the screen.
const one=(sel)=>p.evaluate((sel)=>{
 const e=document.querySelector(sel);
 if(!e)return null;
 const cs=getComputedStyle(e),r=e.getBoundingClientRect(),par=e.parentElement.getBoundingClientRect();
 return {fs:+parseFloat(cs.fontSize).toFixed(1),line:+r.height.toFixed(1),
  clip:e.scrollWidth>e.clientWidth+1,out:r.right>par.right+1.5,
  docOver:document.documentElement.scrollWidth-window.innerWidth};
},sel);
const read=async(w,big)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(400);
 await p.evaluate(b=>document.documentElement.classList.toggle('big-text',b),big);
 await p.waitForTimeout(500);
 return {greet:await one('.greet-line'),eyebrow:await one('.listen-eyebrow'),footer:await one('footer')};
};
for(const w of [390,320]){
 const off=await read(w,false),on=await read(w,true);
 const cases=[['greet',15.5,'the hero greeting line'],['eyebrow',14,'the LISTENING HELP eyebrow'],['footer',15.5,'the footer line']];
 for(const [k,min,label] of cases){
  const a=off[k],b=on[k];
  assert.ok(a&&b,label+' is present at '+w+'px');
  assert.ok(a.fs<min,label+' starts small at '+w+'px ('+a.fs+'px)');
  assert.ok(b.fs>=min,label+' follows Larger text at '+w+'px ('+a.fs+' -> '+b.fs+'px)');
  assert.ok(b.line>a.line,label+' line box grows at '+w+'px ('+a.line+' -> '+b.line+'px)');
  assert.equal(b.clip,false,label+' is not clipped at '+w+'px');
  assert.equal(b.out,false,label+' stays inside its row at '+w+'px');
  assert.equal(b.docOver,0,'the page stays screen-wide at '+w+'px ('+label+')');
 }
}
await p.evaluate(()=>document.documentElement.classList.remove('big-text'));
assert.deepEqual(errors,[]);
console.log('PASS hero greeting, LISTENING HELP eyebrow and footer follow Larger text (15.2/11/13 -> 18/14/16px) without clipping at 320 and 390');
});
