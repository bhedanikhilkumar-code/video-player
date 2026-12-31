// Round 6067 fix (w2): a language switch repainted the page in 24-string groups, and the browser
// re-laid out the whole page after every group. On a page this size one re-layout costs about as
// much as the work in the group, so switching to Hindi took ~2.3 s here and ~11 s on worker 4's
// heavy state (a video playing plus the queue editor open) - the same pass in one go takes ~1 s.
// The pass now runs in a few large groups, so the number of full re-layouts is bounded.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{window.__yield0=0;const st=window.setTimeout;window.setTimeout=function(fn,ms){if(!ms)window.__yield0++;return st.apply(this,arguments);};});
const t0=Date.now();
await p.evaluate(()=>document.getElementById('langBtn').click());
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
const ms=Date.now()-t0;
const r=await p.evaluate(()=>({yields:window.__yield0,lang:document.documentElement.lang,btn:document.getElementById('langBtn').textContent,faq:(document.getElementById('faq1s')||{}).textContent,rows:document.querySelectorAll('#scBox li').length}));
assert.equal(r.lang,'hi','the page switched to Hindi');
assert.match(r.btn,/ગુજરાતી/,'the language button offers the next language');
assert.match(r.faq,/[\u0900-\u097F]/,'the page really is repainted in Hindi, not just relabelled');
assert.ok(r.rows>20,'the shortcut rows are still on the page');
assert.ok(r.yields>=1,'the pass still yields so a slow phone is not frozen');
assert.ok(r.yields<=12,`the pass broke the page into ${r.yields} groups, so the browser re-laid out the whole page ${r.yields} times; it should be a few large groups`);
assert.deepEqual(errors,[]);
console.log('PASS a language switch repaints in a few large groups ('+r.yields+' yields, '+ms+' ms)');});
