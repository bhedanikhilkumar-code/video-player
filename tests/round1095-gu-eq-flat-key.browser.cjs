const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const html=await p.evaluate(()=>document.getElementById('sc47').textContent);
assert.match(html,/\u0a87\u0a95\u0acd\u0ab5\u0ac7\u0ab2\u0abe\u0a87\u0a9d\u0ab0 \u0aaa\u0abe\u0a9b\u0ac1\u0a82 \u0aab\u0acd\u0ab2\u0ac7\u0a9f/,html);assert.doesNotMatch(html,/with a file open/);
assert.deepEqual(errors,[]);console.log('PASS Gujarati shortcut row sc47');});
