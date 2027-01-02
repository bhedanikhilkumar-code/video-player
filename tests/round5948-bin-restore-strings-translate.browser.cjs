// Round 5948 fix (w2): the bin's "already empty" / "bin restored" / 20-removal cap notes and the two
// failed playlist-restore answers had no translation rows, so T() fell back to English in Hindi and
// Gujarati. The cap note is read off the real bin panel; the two restore answers are registered by the
// playlist row builder, so a playlist row has to be on screen before they exist.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
// twenty removals fill the bin to its cap, which is what makes the panel show the cap note
const rows=[];for(let i=0;i<20;i++)rows.push({list:i%2?'later':'favs',item:{id:'bin5948'+String(i).padStart(4,'0'),title:'clip '+i},at:Date.now()-i*1000});
await p.evaluate((r)=>{localStorage.setItem('vp-bin.v1',JSON.stringify(r));localStorage.setItem('vp-playlists.v1',JSON.stringify([{name:'Round 5948 list',items:[{id:'pl5948item1',title:'one'}]}]));},rows);
await boot();
await p.waitForFunction(()=>document.querySelectorAll('#plList .pl-item').length>0,null,{timeout:8000});
const KEYS=['Bin is already empty','Bin restored','The bin keeps the last 20 removals - anything older cannot be brought back.','Could not restore it: a playlist with that name exists now.','Could not restore it: the playlist list is full at 30.'];
const got=await p.evaluate((ks)=>ks.map(k=>window.T(k)),KEYS);
KEYS.forEach((k,i)=>{ assert.notEqual(got[i],k,'this key still falls back to English: '+k); assert.match(got[i],/[\u0900-\u097F\u0A80-\u0AFF]/,'translated text expected for: '+k+' got: '+got[i]); });
await p.waitForFunction(()=>document.getElementById('binBtn')!==null);
await p.click('#binBtn');
await p.waitForFunction(()=>document.getElementById('binCap7363')!==null,null,{timeout:8000});
const cap=(await p.evaluate(()=>document.getElementById('binCap7363').textContent)).trim();
assert.match(cap,/बिन में पिछले 20|બિનમાં છેલ્લા 20/,'the cap note on screen is translated, got: '+cap);
assert.deepEqual(errors,[]);console.log('PASS the bin and failed-restore notes are translated');});
