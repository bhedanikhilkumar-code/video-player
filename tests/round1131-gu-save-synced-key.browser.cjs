const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const html=await p.evaluate(()=>document.getElementById('sc51').textContent);
assert.match(html,/\u0aa8\u0ab5\u0abe \u0a9f\u0abe\u0a87\u0aae\u0abf\u0a82\u0a97 \u0ab8\u0abe\u0aa5\u0ac7 \u0ab8\u0aac\u0a9f\u0abe\u0a87\u0a9f\u0ab2 \u0ab8\u0ac7\u0ab5 \u0a95\u0ab0\u0acb/,html);assert.doesNotMatch(html,/with a file open/);
assert.deepEqual(errors,[]);console.log('PASS Gujarati shortcut row sc51');});
