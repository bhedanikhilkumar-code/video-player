// Round 6059 fix (w2): the shortcut sheet is a modal dialog that covers the whole screen, but the
// player's keys still reached the page behind it. A reader who opened the list and pressed Space to
// page down started the video instead, the arrows seeked and M muted, all of it hidden behind the
// sheet. The sheet now keeps those keys to itself while it is open.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.keyboard.press('?');
await p.waitForSelector('#scHelpOverlay',{timeout:8000});
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>lpVideo.readyState>=2);
await p.evaluate(()=>{lpVideo.pause();lpVideo.currentTime=0;document.querySelector('#scHelpOverlay .sc-help-card').focus();});
await p.waitForTimeout(200);
await p.keyboard.press(' ');
await p.waitForTimeout(350);
assert.equal(await p.evaluate(()=>lpVideo.paused),true,'Space does not start playback behind the sheet');
await p.keyboard.press('m');
await p.waitForTimeout(250);
assert.equal(await p.evaluate(()=>lpVideo.muted),false,'M does not mute behind the sheet');
await p.keyboard.press('ArrowRight');
await p.waitForTimeout(350);
assert.equal(await p.evaluate(()=>lpVideo.currentTime),0,'the arrow keys do not seek behind the sheet');
// Space now scrolls the list instead of starting the video
await p.evaluate(()=>{document.querySelector('#scHelpOverlay .sc-help-card').scrollTop=0;});
await p.keyboard.press(' ');
await p.waitForTimeout(350);
assert.ok(await p.evaluate(()=>document.querySelector('#scHelpOverlay .sc-help-card').scrollTop)>0,'Space scrolls the list instead');
await p.evaluate(()=>{document.querySelector('#scHelpOverlay .sc-help-card').scrollTop=0;document.querySelector('#scHelpOverlay .sc-help-card').focus();});
await p.keyboard.press('Tab');
assert.equal(await p.evaluate(()=>!!document.querySelector('#scHelpOverlay')&&document.getElementById('scHelpOverlay').contains(document.activeElement)),true,'Tab still stays inside the sheet');
await p.keyboard.press('Escape');
await p.waitForTimeout(250);
assert.equal(await p.evaluate(()=>!!document.getElementById('scHelpOverlay')),false,'Escape still closes the sheet');
assert.deepEqual(errors,[]);console.log('PASS the shortcut sheet keeps the player keys to itself');});
