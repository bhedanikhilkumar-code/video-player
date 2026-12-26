// Round 6004 fix (w2): with the captions hidden, searching the subtitles jumped to the match and said
// "1 / 1 match" while the screen stayed empty. The search line now says the captions are off, using the
// chip's own words, so a jump to a blank moment reads as what it is.
const assert=require('node:assert/strict'),path=require('node:path');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);
await p.locator('#lpSubFile').setInputFiles(''+path.join(__dirname,'f6-sync.vtt')+'');
await p.waitForTimeout(900);
const msg=()=>p.evaluate(()=>document.getElementById('lpSubSearchMsg').textContent.trim());
const search=async q=>{const i=await p.$('#lpSubSearchQ');await i.fill(q);await p.waitForTimeout(350);return msg();};
assert.doesNotMatch(await search('hello'),/Subtitles off/,'with the captions showing the line says nothing about them being off');
await p.evaluate(()=>document.getElementById('lpSubOff').click());
await p.waitForTimeout(400);
const hidden=await search('hello');
assert.match(hidden,/1 match/,'the match is still found, got: '+hidden);
assert.match(hidden,/Subtitles off/,'and the line says the captions are off, got: '+hidden);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
const hi=await search('hello');
assert.match(hi,/सबटाइटल बंद/,'the note follows the language, got: '+hi);
await p.evaluate(()=>document.getElementById('lpSubOff').click());
await p.waitForTimeout(400);
assert.doesNotMatch(await search('hello'),/सबटाइटल बंद/,'showing the captions again drops the note');
assert.deepEqual(errors,[]);console.log('PASS the subtitle search says when the captions are off');});
