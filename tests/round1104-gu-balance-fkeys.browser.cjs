const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const html=await p.evaluate(()=>document.getElementById('sc48').textContent);
assert.match(html,/\u0aac\u0ac7\u0ab2\u0ac7\u0aa8\u0acd\u0ab8 \u0aa1\u0abe\u0aac\u0ac7 \/ \u0a9c\u0aae\u0aa3\u0ac7/,html);assert.doesNotMatch(html,/with a file open/);
assert.deepEqual(errors,[]);console.log('PASS Gujarati shortcut row sc48');});
