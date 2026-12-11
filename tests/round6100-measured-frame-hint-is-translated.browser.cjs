// Round 6100 fix (w2): the Precision controls hint has two sentences, and only the hand-picked one had
// rows. When the step is the file's own measured frame - the case that shows without the reader picking
// a frame rate - the hint fell back to English in Hindi and Gujarati. This reads that hint off the page
// with the measured case showing, the way a reader sees it.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const HINT=()=>p.evaluate(()=>document.getElementById('lpFrameHint').textContent.trim());
const EN="Pauses the video. One step is this file's own frame, measured while it plays.";
const HI='वीडियो रुकता है. एक कदम इसी फ़ाइल का अपना फ्रेम है, जो चलते समय नापा जाता है.';
const GU='વીડિયો થોભે છે. એક પગલું આ જ ફાઇલનું પોતાનું ફ્રેમ છે, જે ચાલતી વખતે માપવામાં આવે છે.';
await p.setInputFiles('#lpFile','/tmp/fix6099.mp4');
await p.waitForTimeout(1800);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});});
await p.waitForTimeout(2200);
assert.ok(await p.evaluate(()=>window.__vpFrameMs7604.get())>0,'the file has a measured frame step');
assert.equal(await HINT(),EN,'the measured case is the one on screen');
await p.click('#langBtn');   // English -> Hindi
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
assert.equal(await HINT(),HI);
await p.click('#langBtn');   // Hindi -> Gujarati
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.equal(await HINT(),GU);
assert.deepEqual(errors,[]);
console.log('PASS the measured-frame hint reads in Hindi and Gujarati');});
