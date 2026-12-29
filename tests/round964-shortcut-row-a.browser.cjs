const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const html=await p.evaluate(()=>{var r=document.getElementById('sc32');return r?r.innerHTML:''});
assert.match(html,/skip silence/);assert.equal((html.match(/<b>/g)||[]).length,4);
assert.deepEqual(errors,[]);console.log('PASS shortcut row sc32 lists the four file-player keys');});
