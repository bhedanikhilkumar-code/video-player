// Round 6012 fix (w2): with a subtitle file loaded and showing, Y turns the subtitles off instead
// of copying the link. The shortcut help named only the link meaning, so the key looked broken.
// The help row names both meanings now, in all three languages, and this pins the behaviour it
// describes.
const assert=require('node:assert/strict');const path=require('node:path');
require('./round538-harness.cjs')(async({p,errors})=>{
const row=()=>p.evaluate(()=>document.getElementById('sc17').textContent);
await p.keyboard.press('?');await p.waitForTimeout(500);
assert.match(await row(),/subtitles on: turn them off first/,'the help names the subtitle meaning, got: '+await row());
await p.keyboard.press('Escape');await p.waitForTimeout(300);
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);
await p.locator('#lpSubFile').setInputFiles(''+path.join(__dirname,'f6-sync.vtt')+'');
await p.waitForTimeout(900);
assert.equal(await p.evaluate(()=>window.__vpSubHidden5957()),false,'the subtitles start showing');
await p.evaluate(()=>document.body.focus());await p.keyboard.press('y');await p.waitForTimeout(500);
assert.equal(await p.evaluate(()=>window.__vpSubHidden5957()),true,'Y turns them off, as the help now says');
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
await p.keyboard.press('?');await p.waitForTimeout(500);
assert.match(await row(),/सबटाइटल चालू हों तो पहले वे बंद होंगे/,'and the Hindi row says it too, got: '+await row());
assert.deepEqual(errors,[]);console.log('PASS the help names both meanings of Y');});
