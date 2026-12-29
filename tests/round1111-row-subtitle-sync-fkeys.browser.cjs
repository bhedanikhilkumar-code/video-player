const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const html=await p.evaluate(()=>{var r=document.getElementById('sc49');return r?r.innerHTML:''});
assert.match(html,/earlier or later by/);assert.equal((html.match(/<b>/g)||[]).length,2);
assert.deepEqual(errors,[]);console.log('PASS shortcut row sc49');});
