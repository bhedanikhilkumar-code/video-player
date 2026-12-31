const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const st=id=>p.evaluate(i=>document.getElementById(i).getAttribute('aria-pressed'),id);
for(const [key,id] of [[';','lpSilBtn'],["'",'lpLoudBtn']]){const a=await st(id);await p.keyboard.press(key);assert.notEqual(await st(id),a,key);await p.keyboard.press(key);assert.equal(await st(id),a,key);}
assert.deepEqual(errors,[]);console.log('PASS semicolon and apostrophe toggle skip silence and loudness match');});
