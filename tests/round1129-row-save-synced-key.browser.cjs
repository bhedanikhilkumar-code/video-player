const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const html=await p.evaluate(()=>{var r=document.getElementById('sc51');return r?r.innerHTML:''});
assert.match(html,/save the subtitles with the new timing/);assert.equal((html.match(/<b>/g)||[]).length,1);
assert.deepEqual(errors,[]);console.log('PASS shortcut row sc51');});
