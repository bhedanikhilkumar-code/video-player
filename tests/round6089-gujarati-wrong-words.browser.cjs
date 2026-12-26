// Round 6089 fix (w2): six Gujarati rows carried a wrong word or a letter from another script.
// A scan of every Gujarati word against the spellings the rest of the app uses turned them up:
// a Gurmukhi zero inside "੦રેક", "વીડિયોએ" for વીડિયોથી, "હડી" (heel) for હાલ, "ઝપળી" for ઝડપી,
// "ફાક્ત" for ફક્ત, and the ઈ spellings of subtitle/timing/file where the app writes ઇ.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const keys=['Save every video matching the search to Watch later','Watch later is full at 50 videos.','Need at least 2 more videos after the current one to sort.','Voice pitch at high speed: natural sound or the classic fast voice. Files only.','Subtitle timing remembered per file','(Remembered for this video.)'];
const got=await p.evaluate(ks=>ks.map(k=>[k,window.T(k)]),keys);
const val=k=>{const f=got.find(r=>r[0]===k);return f?f[1]:null;};
assert.match(val('Save every video matching the search to Watch later'),/દરેક વીડિયો/,'the search-to-Watch-later row says દરેક');
assert.match(val('Watch later is full at 50 videos.'),/વ.ડિયોથી ભરાયું છે/,'the full list says વીડિયોથી, not વીડિયોએ');
assert.match(val('Need at least 2 more videos after the current one to sort.'),/હાલ ચાલતા વીડિયો/,'the sort hint says હાલ, not હડી');
const pitch=val('Voice pitch at high speed: natural sound or the classic fast voice. Files only.');
assert.match(pitch,/ઝડપી સ્પીડે/,'the pitch row says ઝડપી');
assert.match(pitch,/ફક્ત ફાઇલો/,'and ફક્ત');
assert.match(val('Subtitle timing remembered per file'),/સબટાઇટલનું ટાઇમિંગ/,'subtitle and timing take the ઇ spelling');
assert.match(val('(Remembered for this video.)'),/આ વિડિયો માટે/,'and so does file');
for(const [k,v] of got) assert.doesNotMatch(v,/[\u0A00-\u0A7F]/,`${k} carries no Gurmukhi letter: ${v}`);
assert.deepEqual(errors,[]);
console.log('PASS six Gujarati rows say the right word, in the app\'s own letters');});
