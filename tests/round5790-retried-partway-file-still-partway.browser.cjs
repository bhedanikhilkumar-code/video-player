const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5790: a picked file that plays and then hits damage says "This file stopped partway...".
// Retry it and the same damage is hit again, but the reload had reset the has-played fact and left
// the card on "Source reloaded. Press Play when ready.", so both surfaces fell back to blaming the
// format - for a file that had just played four seconds of itself.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-filepart5790-'));
const f=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f); const cut=path.join(dir,'cut.mp4'); fs.writeFileSync(cut, full.slice(0,Math.round(full.length*0.62)));
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent.trim());
const cardText=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent.trim());
const T=k=>p.evaluate(k=>T(k),k);
const LINEPART='This file stopped partway. It looks damaged or incomplete, so try another copy.';
const CARDPART='This source stopped partway. The file looks damaged or incomplete, so try another copy.';
await p.setInputFiles('#lpFile',cut);
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:20000});
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:25000});
await p.waitForTimeout(600);
assert.equal(await msg(),await T(LINEPART),'the first failure says the file stops partway ('+JSON.stringify(await msg())+')');
await p.evaluate(()=>{const r=document.getElementById('recoveryRetry346');if(r&&!r.disabled)r.click();});
// Press Play again: the reload restored the last good position and the same damage is hit again.
await p.waitForTimeout(1200);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:25000});
await p.waitForTimeout(800);
assert.equal(await msg(),await T(LINEPART),'after the retry the same damage still reads as partway, not as a format problem ('+JSON.stringify(await msg())+')');
assert.equal(await cardText(),await T(CARDPART),'and the card agrees ('+JSON.stringify(await cardText())+')');
assert.ok((await cardText()).indexOf('Source reloaded')<0,'the card does not claim the reload is fine while the source has errored');
assert.deepEqual(errors,[]);
console.log('PASS a retried partway file still reads as partway');
});
