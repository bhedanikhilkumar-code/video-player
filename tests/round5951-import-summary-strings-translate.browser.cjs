// Round 5951 fix (w2): the import and restore summaries (restore points, chapter-list cap, skipped empty
// playlists, shortened name, filters-ignored history export) had no hi/gu row, so only their counts
// translated. Placeholders must survive the translation or the counts would be lost at runtime.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const KEYS=['{n} restore points imported. {d} did not fit: the card keeps 6.','Restore point saved. The oldest point was dropped: this card keeps 6.','Chapter lists are full at 50 files. Chapter lists for {n} files were dropped.','Chapter lists are full at 50 files. The chapters saved for "{f}" were dropped.','1 empty playlist was skipped.','empty playlists were skipped.','the name was cut to 120 characters','the whole history, filters ignored'];
const HOLD={'{n} restore points imported. {d} did not fit: the card keeps 6.':['{n}','{d}'],'Chapter lists are full at 50 files. Chapter lists for {n} files were dropped.':['{n}'],'Chapter lists are full at 50 files. The chapters saved for "{f}" were dropped.':['{f}']};
for(const lang of ['hi','gu']){
  await p.click('#langBtn');
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
  await p.waitForTimeout(900);
  const shown=await p.evaluate(()=>JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').lang);
  assert.equal(shown,lang,'expected the language switch to land on '+lang+', got '+shown);
  const got=await p.evaluate((ks)=>ks.map(k=>window.T(k)),KEYS);
  const re=lang==='hi'?/[\u0900-\u097F]/:/[\u0A80-\u0AFF]/;
  KEYS.forEach((k,i)=>{ assert.notEqual(got[i],k,'still falls back to English in '+lang+': '+k); assert.match(got[i],re,'translated text expected in '+lang+' for: '+k+' got: '+got[i]); (HOLD[k]||[]).forEach((ph)=>assert.ok(got[i].includes(ph),'placeholder '+ph+' lost in '+lang+' for: '+k+' got: '+got[i])); });
}
assert.deepEqual(errors,[]);console.log('PASS the import and restore summaries are translated in both languages');});
