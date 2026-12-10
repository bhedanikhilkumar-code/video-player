const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.emulateMedia({forcedColors:'active'});await p.waitForTimeout(200);
const read=()=>p.evaluate(()=>{const act=document.querySelector('.feat.active'),plain=[...document.querySelectorAll('.feat')].find(a=>a!==act);
 const cs=el=>{const s=getComputedStyle(el);return {bw:parseFloat(s.borderTopWidth),ow:parseFloat(s.outlineWidth),os:s.outlineStyle,bg:s.backgroundColor,color:s.color};};
 return {active:cs(act),plain:cs(plain),forced:matchMedia('(forced-colors: active)').matches};});
const r=await read();
assert.ok(r.forced,'the forced-colors media query is active in this test');
assert.equal(r.active.bg,r.plain.bg,'forced colors strips the background that used to mark the active chip');
assert.ok(r.active.ow>=2&&r.active.os!=='none','the active menu chip keeps a visible marker in forced colors (outline '+r.active.ow+'px '+r.active.os+')');
assert.ok(r.plain.ow<2||r.plain.os==='none','inactive chips stay unmarked (outline '+r.plain.ow+'px '+r.plain.os+')');
await p.emulateMedia({forcedColors:'none'});
assert.deepEqual(errors,[]);console.log('PASS the active menu chip is still marked when the OS forces its own colours');});
