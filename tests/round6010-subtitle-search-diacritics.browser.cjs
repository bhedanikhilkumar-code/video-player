// Round 6010 fix (w2): a Hindi or Gujarati subtitle is written with or without the chandrabindu
// and the nukta, so searching either spelling of a word must find the line. The search compared
// raw text before this: the cue reads "आँकड़े बढ़ रहे हैं" and "आंकड़े" found nothing.
const assert=require('node:assert/strict');const path=require('node:path');
require('./round538-harness.cjs')(async({p,errors})=>{
const sub=''+path.join(__dirname,'round6010-hindi.vtt')+'';
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);
await p.locator('#lpSubFile').setInputFiles(sub);
await p.waitForTimeout(1000);
const msg=()=>p.evaluate(()=>document.getElementById('lpSubSearchMsg').textContent.trim());
await p.fill('#lpSubSearchQ','आँकड़े');await p.waitForTimeout(500);
assert.match(await msg(),/^1 match/, 'the exact spelling finds the line, got: '+await msg());
await p.fill('#lpSubSearchQ','आंकड़े');await p.waitForTimeout(500);
assert.match(await msg(),/^1 match/, 'the anusvara spelling finds it too, got: '+await msg());
await p.fill('#lpSubSearchQ','बढ़');await p.waitForTimeout(500);
assert.match(await msg(),/^1 match/, 'and a word without either mark still matches, got: '+await msg());
await p.fill('#lpSubSearchQ','कुछ नहीं');await p.waitForTimeout(500);
assert.match(await msg(),/कुछ नहीं मिला|No matches/, 'a word that is not there still says so, got: '+await msg());
assert.deepEqual(errors,[]);console.log('PASS subtitle search matches either spelling');});
