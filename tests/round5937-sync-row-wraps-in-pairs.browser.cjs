const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const cy=(sel)=>p.evaluate((s)=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return Math.round(r.top+r.height/2);},sel);
const boot=async(w,h)=>{await p.setViewportSize({width:w,height:h});};
await boot(390,844);
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(400);
await p.locator('#lpSubFile').setInputFiles(''+require('path').join(__dirname,'f6-sync.vtt')+'');await p.waitForTimeout(600);
await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.querySelectorAll('details').forEach(d=>d.open=true);});
await p.waitForFunction(()=>{const e=document.querySelector('#lpSubMinus5');return !!e&&getComputedStyle(e).fontSize==='12px';},null,{timeout:8000}).catch((e) => { throw new Error('round5937: the sync row never came up at its 12px size, so the boxes measured below are not the ones this guard compares: ' + e.message); });
await p.waitForTimeout(300);
const m5=await cy('#lpSubMinus5'), p5=await cy('#lpSubPlus5'), v=await cy('#lpSubSyncVal'), rs=await cy('#lpSubSyncReset');
assert.ok(m5!==null&&p5!==null&&v!==null&&rs!==null,'the sync row is on the page');
assert.ok(Math.abs(m5-p5)<10,'on a phone the two five-second chips stay on one line ('+m5+' vs '+p5+')');
assert.ok(Math.abs(m5-v)<10,'and the timing readout sits between them on that line ('+m5+' vs '+v+')');
assert.ok(rs-v>20,'the Reset chip drops to the next line instead of sitting beside the +5 s chip ('+rs+' vs '+v+')');
await boot(1200,900);
await p.waitForTimeout(400);
const rs2=await cy('#lpSubSyncReset'), v2=await cy('#lpSubSyncVal');
assert.ok(Math.abs(rs2-v2)<10,'on a wide screen the whole row still fits on one line ('+rs2+' vs '+v2+')');
assert.deepEqual(errors,[]);console.log('PASS the sync row wraps in pairs on a phone');});
