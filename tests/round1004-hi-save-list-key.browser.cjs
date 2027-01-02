const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
for(let i=0;i<1;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
const html=await p.evaluate(()=>document.getElementById('sc37').textContent);
assert.match(html,/\u091f\u0947\u0915\u094d\u0938\u094d\u091f \u092b\u093c\u093e\u0907\u0932/,html);assert.doesNotMatch(html,/with a file open/);
assert.deepEqual(errors,[]);console.log('PASS Hindi shortcut row sc37');});
