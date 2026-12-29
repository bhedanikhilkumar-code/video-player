const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
// Releasing a chapter loop left "Looping chapter 0:10 - 0:20." in the status line, still
// reporting a loop that was no longer running while the chip next to it showed it off. The
// line also kept the language it was written in.
function wav(ms){const n=Math.round(8*ms),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
await p.locator('#lpFile').setInputFiles({name:'chapters5568.wav',mimeType:'audio/wav',buffer:wav(8000)});
await p.waitForFunction(()=>Number.isFinite(document.getElementById('lpVideo').duration));
await p.evaluate(()=>{document.getElementById('lpVideo').currentTime=1;});await p.waitForTimeout(300);
await p.locator('#lpChAdd').click();await p.waitForTimeout(200);
await p.evaluate(()=>{document.getElementById('lpVideo').currentTime=5;});await p.waitForTimeout(300);
await p.locator('#lpChAdd').click();await p.waitForTimeout(300);
const chips=await p.locator('#lpChList .ch-item').count();
assert.ok(chips>=2,'two chapters are listed ('+chips+')');
await p.locator('#lpChList .ch-item').first().locator('button.ch-mini').nth(0).click();
await p.waitForTimeout(400);
const on=await msg();
assert.ok(/Looping chapter/.test(on),'the line says a chapter loop is running ('+JSON.stringify(on)+')');
// release it the same way it was set
await p.locator('#lpChList .ch-item').first().locator('button.ch-mini').nth(0).click();
await p.waitForTimeout(500);
const off=await msg();
assert.equal(off,await T('Chapter loop off.'),'releasing the loop replaces the line instead of leaving it on ('+JSON.stringify(off)+')');
// and the loop note itself follows a language switch
await p.locator('#lpChList .ch-item').first().locator('button.ch-mini').nth(0).click();
await p.waitForTimeout(400);
const on2=await msg();
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
const hi=await msg();
assert.notEqual(hi,on2,'the looping line is rebuilt in the new language ('+JSON.stringify({on2,hi})+')');
assert.ok(hi.indexOf('Looping chapter')<0,'no English "Looping chapter" left after switching to Hindi ('+JSON.stringify(hi)+')');
assert.deepEqual(errors,[]);
console.log('PASS a released chapter loop stops claiming to loop, in EN and HI: '+JSON.stringify({on,off,hi}));
});
