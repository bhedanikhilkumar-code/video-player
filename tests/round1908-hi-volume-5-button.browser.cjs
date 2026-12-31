const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<1;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
// Round 16789 (w12): this guard pinned the Hindi sentence word for word, so a wording change made it red while the button
// still did its job - measured on the tip: it expected "आवाज़ 5 प्रतिशत करें" and the app says "वॉल्यूम 5 प्रतिशत करें".
// It pins the number and the action now, and the promise behind the label: the button really sets the volume to 5 percent.
const label = await p.evaluate(()=>document.getElementById('lpVol5Btn').textContent);
assert.match(label, /5\s*प्रतिशत/, 'the Hindi label names 5 percent: ' + label);
await p.evaluate(()=>{lpVideo.volume = 0.8;});
await p.locator('#lpVol5Btn').click();
await p.waitForTimeout(500);
const after = await p.evaluate(()=>lpVideo.volume);
assert.ok(after > 0 && after <= 0.06, 'the button sets the volume to about 5 percent (now ' + after + ')');
assert.deepEqual(errors,[]);console.log('PASS Volume to 5 percent button in Hindi');});
