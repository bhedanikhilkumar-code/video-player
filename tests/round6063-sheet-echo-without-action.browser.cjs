// Round 6063 fix (w2): round 6059 stopped the player's keys reaching the page while the shortcut sheet
// is open, and that also silenced the sheet's key echo - the light on the key cap that tells a reader
// which row belongs to the key they just pressed, which is the whole point of pressing keys with the
// list open. The echo lights again; the player still stays quiet.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.keyboard.press('?');
await p.waitForSelector('#scHelpOverlay',{timeout:8000});
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>lpVideo.readyState>=2);
await p.evaluate(()=>{lpVideo.pause();lpVideo.muted=false;document.querySelector('#scHelpOverlay .sc-help-card').focus();});
await p.waitForTimeout(250);
await p.keyboard.press('m');
await p.waitForTimeout(300);
const lit=await p.evaluate(()=>{const b=document.querySelector('#scBox [id="sc5"] b');return b?b.classList.contains('key-echo'):'missing';});
assert.equal(lit,true,'the M cap lights while the sheet is open, got: '+lit);
assert.equal(await p.evaluate(()=>lpVideo.muted),false,'and the video is still not muted behind the sheet');
await p.keyboard.press(' ');
await p.waitForTimeout(300);
assert.equal(await p.evaluate(()=>lpVideo.paused),true,'Space still does not start playback behind the sheet');
assert.equal(await p.evaluate(()=>{const b=document.querySelector('#scBox [id="sc1"] b');return b?b.classList.contains('key-echo'):'missing';}),true,'and the Space cap lights too');
assert.deepEqual(errors,[]);console.log('PASS the sheet lights the pressed key without playing behind it');});
