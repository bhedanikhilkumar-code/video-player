// Round 6093 fix (w2): two rows kept an English name inside a translated sentence. The tilt hint
// said "Calm motion चालू होने पर..." while the app's own chip calls that setting "शांत गति" /
// "શાંત ગતિ", and the sort hint said "सॉर्ट को Newest पर लौटाएंगे" while the sort chip calls it
// "नया पहले" / "નવું પહેલા". A reader on Hindi or Gujarati sees a word they never chose.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const T=k=>p.evaluate(x=>window.T(x),k);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
let tilt=await T('Tilt stays off while Calm motion is on.');
assert.doesNotMatch(tilt,/Calm motion/,'the Hindi tilt hint no longer says Calm motion: '+tilt);
assert.match(tilt,/शांत गति/,'it uses the chip\'s own words: '+tilt);
let sort=await T('Sort is A to Z, so the new order shows when you switch Sort back to Newest.');
assert.doesNotMatch(sort,/Newest/,'the Hindi sort hint no longer says Newest: '+sort);
assert.match(sort,/नया पहले/,'it uses the sort chip\'s words: '+sort);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
tilt=await T('Tilt stays off while Calm motion is on.');
assert.doesNotMatch(tilt,/Calm motion/,'the Gujarati tilt hint no longer says Calm motion: '+tilt);
assert.match(tilt,/શાંત ગતિ/,'it uses the chip\'s own words: '+tilt);
sort=await T('Sort is A to Z, so the new order shows when you switch Sort back to Newest.');
assert.doesNotMatch(sort,/Newest/,'the Gujarati sort hint no longer says Newest: '+sort);
assert.match(sort,/નવું પહેલા/,'it uses the sort chip\'s words: '+sort);
assert.deepEqual(errors,[]);
console.log('PASS both hints name the settings the way their chips do');});
