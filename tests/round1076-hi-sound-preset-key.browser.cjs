const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
for(let i=0;i<1;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
const html=await p.evaluate(()=>document.getElementById('sc45').textContent);
assert.match(html,/\u0905\u0917\u0932\u093e \u0938\u093e\u0909\u0902\u0921 \u092a\u094d\u0930\u0940\u0938\u0947\u091f/,html);assert.doesNotMatch(html,/with a file open/);
assert.deepEqual(errors,[]);console.log('PASS Hindi shortcut row sc45');});
