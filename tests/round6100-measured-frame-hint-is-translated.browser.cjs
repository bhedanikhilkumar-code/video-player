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
// Round 8516: this opened a clip another lane left in /tmp, so it could not run anywhere else - ENOENT
// before the first assertion. It makes its own clip now, the way 5737 and 6103 do.
const cp=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const clip6100=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'r6100-')),'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=30:duration=6','-c:v','libx264','-preset','ultrafast','-crf','40','-movflags','+faststart','-y',clip6100]);
await p.setInputFiles('#lpFile',clip6100);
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
