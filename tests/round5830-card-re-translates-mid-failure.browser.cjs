const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5830: a failure line can sit on screen for as long as the person leaves it there, and switching
// language has to move every part of the recovery card with it - the summary, the hint, the source
// position line and the message. A card that re-translated its message but not its hint would leave the
// reader with two languages in one panel, which is the same stale-sentence class as a count that keeps
// running after its event.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-lang5830-'));
const bad=path.join(dir,'broken.mp4');
fs.writeFileSync(bad,'not media\n');
const read=()=>p.evaluate(()=>{const b=document.getElementById('localRecovery346');return {summary:b.querySelector('summary').textContent.trim(),hint:b.querySelector('p').textContent.trim(),msg:document.getElementById('recoveryMsg346').textContent.trim(),pos:document.getElementById('recoveryPosition346').textContent.trim()};});
const dev=s=>/[\u0900-\u097F]/.test(s);
await p.setInputFiles('#lpFile',[bad]);
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:15000});
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
await p.waitForTimeout(400);
const en=await read();
assert.ok(!dev(en.summary)&&!dev(en.msg),'the card starts in English');
await p.evaluate(()=>window.__vpSetLangOnce('hi'));
await p.waitForTimeout(700);
const hi=await read();
assert.ok(dev(hi.summary),'the summary re-translates');
assert.ok(dev(hi.hint),'the hint re-translates');
assert.ok(dev(hi.msg),'the failure message re-translates');
assert.ok(dev(hi.pos),'the position line re-translates');
assert.notEqual(hi.msg,en.msg,'the message is not the English one any more');
});
