const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const html=await p.evaluate(()=>{var r=document.getElementById('sc43');return r?r.innerHTML:''});
assert.match(html,/choose more files/);assert.equal((html.match(/<b>/g)||[]).length,1);
assert.deepEqual(errors,[]);console.log('PASS shortcut row sc43');});
