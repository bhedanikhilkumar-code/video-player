const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const read=()=>p.evaluate(()=>{const s=document.querySelector('section'),cs=getComputedStyle(s);
 return {bw:parseFloat(cs.borderTopWidth),hair:getComputedStyle(document.documentElement).getPropertyValue('--hairline').trim()};});
const before=await read();
assert.ok(before.bw<=1.5,'with no OS contrast preference a section keeps its thin border ('+before.bw+'px)');
await p.emulateMedia({contrast:'more'});await p.waitForTimeout(200);
const after=await read();
assert.ok(after.bw>=2,'with the OS increase-contrast preference on, sections get a 2px border ('+after.bw+'px)');
await p.emulateMedia({contrast:'no-preference'});await p.waitForTimeout(200);
const back=await read();
assert.ok(back.bw<=1.5,'turning the preference off restores the thin border ('+back.bw+'px)');
assert.deepEqual(errors,[]);console.log('PASS the OS increase-contrast preference thickens borders and is reversible');});
