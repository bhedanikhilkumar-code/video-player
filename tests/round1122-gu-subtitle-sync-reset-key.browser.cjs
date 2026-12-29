const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const html=await p.evaluate(()=>document.getElementById('sc50').textContent);
assert.match(html,/\u0ab8\u0aac\u0a9f\u0abe\u0a87\u0a9f\u0ab2 \u0a9f\u0abe\u0a87\u0aae\u0abf\u0a82\u0a97 \u0aaa\u0abe\u0a9b\u0ac1\u0a82 \u0ab6\u0ac2\u0aa8\u0acd\u0aaf/,html);assert.doesNotMatch(html,/with a file open/);
assert.deepEqual(errors,[]);console.log('PASS Gujarati shortcut row sc50');});
