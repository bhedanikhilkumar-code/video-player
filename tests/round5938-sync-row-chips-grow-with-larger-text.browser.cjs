// The phone rule that fits the sync row on one line must not freeze its text size: the app's
// Larger text setting has to keep working on those chips.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.setViewportSize({width:390,height:844});
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(400);
await p.locator('#lpSubFile').setInputFiles(''+require('path').join(__dirname,'f6-sync.vtt')+'');await p.waitForTimeout(500);
await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.querySelectorAll('details').forEach(d=>d.open=true);});
await p.waitForTimeout(400);
const read=()=>p.evaluate(()=>{const c=document.querySelector('#lpSubMinus5');const r=c.getBoundingClientRect();const v=document.getElementById('lpSubSyncVal').getBoundingClientRect();return {fs:parseFloat(getComputedStyle(c).fontSize),chip:Math.round(r.top+r.height/2),val:Math.round(v.top+v.height/2)};});
const plain=await read();
assert.ok(plain.fs>=10,'the chips keep a readable size on a phone, got '+plain.fs);
assert.ok(Math.abs(plain.chip-plain.val)<10,'and the row still fits on one line');
await p.evaluate(()=>{document.documentElement.classList.add('big-text');});
await p.waitForTimeout(300);
const big=await read();
assert.ok(big.fs>plain.fs+1,'Larger text makes the sync chips bigger too ('+plain.fs+'px -> '+big.fs+'px)');
assert.ok(Math.abs(big.chip-big.val)<10,'and the row still fits on one line with larger text');
assert.deepEqual(errors,[]);console.log('PASS the sync chips follow the Larger text setting on a phone');});
