const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const html=await p.evaluate(()=>{var r=document.getElementById('sc33');return r?r.innerHTML:''});
assert.match(html,/mono sound/);assert.equal((html.match(/<b>/g)||[]).length,3);
assert.deepEqual(errors,[]);console.log('PASS shortcut row sc33 lists V, W and Y for a file');});
