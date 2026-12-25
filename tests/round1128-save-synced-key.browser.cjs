const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.locator('#lpSubFile').setInputFiles(''+require('path').join(__dirname,'f6-sync.vtt')+'');await p.waitForTimeout(800);
await p.keyboard.press('F7');await p.waitForTimeout(300);
const dl=p.waitForEvent('download',{timeout:4000});await p.keyboard.press('F9');const dd=await dl;assert.match(dd.suggestedFilename(),/\.(vtt|srt)$/i);
assert.deepEqual(errors,[]);console.log('PASS F9 saves the synced subtitles');});
