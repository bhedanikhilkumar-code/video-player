// Round 5952 fix (w2): the last seven keys round 373 reported - the local-file recorder's storage-full
// answers, its unreadable file, the box's character cap (round 9464 retired the row that named the .txt import's
// cut, which that import no longer makes), the subtitles-off note and the two
// "all pinned" answers. Checked in Hindi and Gujarati at runtime, not just as rows in the table.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const KEYS=['Could not hide that file: browser storage is full or blocked.','Hidden, but its saved position could not be removed: browser storage is full or blocked.','The box holds 6000 characters - a longer list goes in as a text file.','That file could not be read. Pick it again, or copy the links into the box.','Subtitles off','The quick opens are all pinned - unpin them first.','The overlapping videos are all pinned - unpin them first.'];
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
assert.deepEqual(errors,[]);console.log('PASS the last seven keys are translated in both languages');});
