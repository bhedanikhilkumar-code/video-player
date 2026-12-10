// Round 5956 fix (w2): "Subtitles off" does not hide the loaded captions, it discards the picked
// file: the button disappears and the only way back is picking the same file again. The status line
// said "Subtitles turned off.", which reads like a toggle, so the way back went unsaid.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>lpVideo.readyState>=2,null,{timeout:15000});
await p.locator('#lpSubFile').setInputFiles(require('path').join(__dirname,'f6-sync.vtt'));
await p.waitForTimeout(800);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
assert.equal(await p.locator('#lpVideo track').count(),1,'the subtitle track should be loaded first');
await p.evaluate(()=>document.getElementById('lpSubOff').click());
await p.waitForTimeout(400);
assert.equal(await p.locator('#lpVideo track').count(),0,'Subtitles off removes the track');
assert.equal(await p.evaluate(()=>document.getElementById('lpSubOff').hidden),true,'and the button goes away with it');
const msg=(await p.locator('#lpSubMsg').textContent()).trim();
assert.match(msg,/फ़ाइल फिर चुनें/,'the line should say the file has to be picked again, got: '+msg);
await p.click('#langBtn');await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
assert.equal((await p.locator('#lpSubMsg').textContent()).trim(),'Subtitles turned off. Pick the file again to bring them back.','the line follows a language switch back to English');
assert.deepEqual(errors,[]);console.log('PASS the off line says how to bring subtitles back');});
