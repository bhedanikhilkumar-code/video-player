const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
for(let i=0;i<1;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
const html=await p.evaluate(()=>document.getElementById('sc47').textContent);
assert.match(html,/\u0907\u0915\u094d\u0935\u0932\u093e\u0907\u091c\u093c\u0930 \u0935\u093e\u092a\u0938 \u092b\u094d\u0932\u0948\u091f/,html);assert.doesNotMatch(html,/with a file open/);
assert.deepEqual(errors,[]);console.log('PASS Hindi shortcut row sc47');});
