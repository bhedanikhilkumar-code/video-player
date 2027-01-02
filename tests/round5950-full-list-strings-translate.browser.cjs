// Round 5950 fix (w2): the "full at 50" reasons a video was left out had no hi/gu row, so those lines
// read half translated. Checked at runtime in both languages, since the audit only proves a row exists.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const KEYS=['Watch later is full at 50 videos - remove one first.','left out - Watch later is full at 50.','left out - a playlist holds 50 videos.','left out - the queue holds 50 videos.','more did not fit - Watch later is full at 50.','stayed - Watch later is full at 50.','pinned videos were kept'];
const SCRIPTS=[/[\u0900-\u097F]/,'Gujarati'];
for(const lang of ['hi','gu']){
  await p.click('#langBtn');
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
  await p.waitForTimeout(900);
  const shown=await p.evaluate(()=>JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').lang);
  assert.equal(shown,lang,'expected the language switch to land on '+lang+', got '+shown);
  const got=await p.evaluate((ks)=>ks.map(k=>window.T(k)),KEYS);
  const re=lang==='hi'?/[\u0900-\u097F]/:/[\u0A80-\u0AFF]/;
  KEYS.forEach((k,i)=>{ assert.notEqual(got[i],k,'still falls back to English in '+lang+': '+k); assert.match(got[i],re,'translated text expected in '+lang+' for: '+k+' got: '+got[i]); });
}
assert.deepEqual(errors,[]);console.log('PASS the full-list reasons are translated in Hindi and Gujarati');});
