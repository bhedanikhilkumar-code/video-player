const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const html=await p.evaluate(()=>{var r=document.getElementById('sc36');return r?r.innerHTML:''});
assert.match(html,/sort by name/);assert.equal((html.match(/<b>/g)||[]).length,3);
assert.deepEqual(errors,[]);console.log('PASS shortcut row sc36 lists the sort keys');});
