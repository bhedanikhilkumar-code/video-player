const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>{v.pause();v.currentTime=0;const t=v.addTextTrack('subtitles','x','en');t.mode='showing'});
const m=()=>p.evaluate(()=>lpVideo.textTracks[0].mode);
assert.equal(await m(),'showing');await p.keyboard.press('c');assert.equal(await m(),'hidden');
await p.keyboard.press('C');assert.equal(await m(),'showing');
assert.deepEqual(errors,[]);console.log('PASS C toggles subtitle track visibility');});
