// Round 6096 fix (w2): the "split into parts" chips wrote "Part 2" in whatever language was active
// at the press, so a reader who switched language afterwards saw "भाग 2" moments under a Gujarati
// split row, and those names went into the saved list and the backup. Generated part names follow the
// language now; any other moment name is left alone. The split itself needs a library video, so the
// stored list is seeded the way that split would have written it.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const KEY='vp-marks.v1';
const seed={dQw4w9WgXcQ:[{t:5,name:'भाग 2'},{t:20,name:'Chorus'},{t:30,name:'भाग 3'}]};
await p.evaluate(({KEY,seed})=>localStorage.setItem(KEY,JSON.stringify(seed)),{KEY,seed});
await p.reload({waitUntil:'load'});
await p.waitForTimeout(1200);
const names=async()=>p.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k)||'{}');const id=Object.keys(s)[0];return (s[id]||[]).map(m=>m.name);},KEY);
await p.click('#langBtn');   // English -> Hindi
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
assert.deepEqual(await names(),['भाग 2','Chorus','भाग 3'],'Hindi leaves them as they are');
await p.click('#langBtn');   // Hindi -> Gujarati
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const gu=await names();
assert.deepEqual(gu,['ભાગ 2','Chorus','ભાગ 3'],'the generated part names follow the language and the typed one does not: '+gu.join(' | '));
assert.deepEqual(errors,[]);
console.log('PASS moment part names follow the language, typed names do not');});
