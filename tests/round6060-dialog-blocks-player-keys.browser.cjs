// Round 6060 fix (w2): the same leak as the shortcut sheet (round 6059) lived in the dialog the app
// uses for its own questions. With "Clear everything?" on screen, M muted the video and the arrows
// seeked behind the box, and nothing on screen said so. A dialog now keeps the player's keys out of
// the page while it is up; text fields inside it and Escape, Enter and Tab work as before.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>lpVideo.readyState>=2);
await p.evaluate(()=>{lpVideo.pause();lpVideo.currentTime=0;lpVideo.muted=false;window.__ans=null;window.vpConfirm('Clear everything?','Clear').then(v=>{window.__ans=v;});});
await p.waitForTimeout(400);
await p.keyboard.press('m');
await p.waitForTimeout(250);
assert.equal(await p.evaluate(()=>lpVideo.muted),false,'M does not mute behind the dialog');
await p.keyboard.press('ArrowRight');
await p.waitForTimeout(350);
assert.equal(await p.evaluate(()=>lpVideo.currentTime),0,'the arrows do not seek behind the dialog');
await p.keyboard.press(' ');
await p.waitForTimeout(300);
assert.equal(await p.evaluate(()=>lpVideo.paused),true,'Space does not start playback behind the dialog');
// the dialog itself still works: typing in its field, Enter to accept, Escape to cancel
await p.evaluate(()=>{window.__ask=window.vpAsk('Name it','x');});
await p.waitForTimeout(400);
await p.keyboard.type('abc');
await p.waitForTimeout(200);
assert.equal(await p.evaluate(()=>document.activeElement.value),'abc','typing still lands in the dialog field');
await p.keyboard.press('Enter');
await p.waitForTimeout(300);
assert.equal(await p.evaluate(async()=>await window.__ask),'abc','Enter still accepts the typed value');
await p.evaluate(()=>{window.__ask2=window.vpAsk('Name it','y');});
await p.waitForTimeout(400);
await p.keyboard.press('Escape');
await p.waitForTimeout(300);
assert.equal(await p.evaluate(async()=>await window.__ask2),null,'Escape still cancels');
assert.deepEqual(errors,[]);console.log('PASS a dialog keeps the player keys to itself');});
