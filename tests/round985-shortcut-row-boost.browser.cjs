const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const html=await p.evaluate(()=>{var r=document.getElementById('sc35');return r?r.innerHTML:''});
assert.match(html,/volume boost/);assert.equal((html.match(/<b>/g)||[]).length,2);
assert.deepEqual(errors,[]);console.log('PASS shortcut row sc35 lists the curly braces');});
