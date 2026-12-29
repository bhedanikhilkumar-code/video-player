const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
for(let i=0;i<1;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
const html=await p.evaluate(()=>document.getElementById('sc51').textContent);
assert.match(html,/\u0928\u0908 \u091f\u093e\u0907\u092e\u093f\u0902\u0917 \u0915\u0947 \u0938\u093e\u0925 \u0938\u092c\u091f\u093e\u0907\u091f\u0932 \u0938\u0947\u0935 \u0915\u0930\u0947\u0902/,html);assert.doesNotMatch(html,/with a file open/);
assert.deepEqual(errors,[]);console.log('PASS Hindi shortcut row sc51');});
