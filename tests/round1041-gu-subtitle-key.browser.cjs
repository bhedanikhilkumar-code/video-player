const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false');await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const html=await p.evaluate(()=>document.getElementById('sc41').textContent);
assert.match(html,/\u0ab8\u0aac\u0a9f\u0abe\u0a87\u0a9f\u0ab2 \u0aab\u0abe\u0a87\u0ab2 \u0ab2\u0acb\u0aa1/,html);assert.doesNotMatch(html,/with a file open/);
assert.deepEqual(errors,[]);console.log('PASS Gujarati shortcut row sc41');});
