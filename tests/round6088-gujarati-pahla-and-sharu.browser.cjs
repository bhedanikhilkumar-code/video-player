// Round 6088 fix (w2): two Gujarati misspellings the rest of the app does not make. "પહલા" (for
// પહેલા, which the app uses 584 times) appeared in two rows, and "શરુઆત" (for શરૂઆત, used 194
// times) in three - the short િ/ી shapes swapped for ુ/ૂ. A reader notices; the scan that found
// them compares every Gujarati row against the spellings the rest of the app uses.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const keys=['No chapters yet - add one first.','Save a moment first, then take the tour.','Back to the start of the file.','The song plays from the start - tap Next line each time a line starts.','Chapter link copied - it opens at the start of this chapter.'];
const got=await p.evaluate(ks=>ks.map(k=>[k,window.T(k)]),keys);
for(const [k,v] of got){
  if(v===k) continue; // a key with no row is a different check
  assert.doesNotMatch(v,/પહલા/,`${k} still says પહલા: ${v}`);
  assert.doesNotMatch(v,/શરુઆત/,`${k} still says શરુઆત: ${v}`);
}
assert.match(got[0][1],/પહેલા એક ઉમેરો/,'the chapter hint says પહેલા');
assert.match(got[2][1],/શરૂઆતમાં/,'the back-to-start line says શરૂઆતમાં');
assert.deepEqual(errors,[]);
console.log('PASS the two Gujarati spellings now match the rest of the app');});
