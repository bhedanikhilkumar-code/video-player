// Round 6056 fix (w2): the key echo lights the shortcut row for the key just pressed. A key with two
// meanings lit one row only, and one key lit none: "?" lit the sound-preset row and never the row for
// opening the list, and V was not in the map at all, so pressing it lit nothing while rows sc31 and
// sc33 both name it. Every cap for the pressed key lights now.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const lit=(row,idx)=>p.evaluate(([r,i])=>{const el=document.querySelectorAll('#scBox [id="sc'+r+'"] b')[i];return el?el.classList.contains('key-echo'):'missing';},[row,idx]);
await p.keyboard.press('?');
await p.waitForTimeout(250);
assert.equal(await lit(8,0),true,'the row for opening the list lights, got: '+await lit(8,0));
assert.equal(await lit(45,0),true,'and so does the sound-preset row that names the same key');
await p.waitForTimeout(800);
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);
await p.evaluate(()=>document.body.focus());
await p.keyboard.press('v');
await p.waitForTimeout(250);
assert.equal(await lit(33,0),true,'V lights its cap in the file-player row, got: '+await lit(33,0));
assert.equal(await lit(31,0),true,'and in the voice-search row that also names it');
assert.deepEqual(errors,[]);console.log('PASS every shortcut row naming the pressed key lights its cap');});
