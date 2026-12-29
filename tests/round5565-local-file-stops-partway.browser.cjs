const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,errors})=>{
// A picked file that plays and then stops partway is a damaged or incomplete copy. The player's
// status line already said so, but the recovery card under it said "The transfer ended before
// the file did. Check the connection, then retry this source" - there is no transfer and no
// connection for a file off the device, so the advice pointed at the wrong thing. Same class as
// round 5549, where the card blamed a host for a local file that would not decode.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-file5565-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINE='This file stopped partway. It looks damaged or incomplete, so try another copy.';
const PANEL='This source stopped partway. The file looks damaged or incomplete, so try another copy.';
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const panel=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
await p.locator('#lpFile').setInputFiles({name:'half5565.mp4',mimeType:'video/mp4',buffer:part});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error&&v.currentTime>1;},null,{timeout:15000});
assert.equal(await msg(),await T(LINE),'the player names a damaged copy for a picked file');
assert.equal(await panel(),await T(PANEL),'the recovery card talks about the file, not a transfer or a connection');
assert.ok(!/connection|transfer/i.test(await panel()),'no connection or transfer advice for a file off the device ('+JSON.stringify(await panel())+')');
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
assert.equal(await panel(),await T(PANEL),'the card line follows the language switch');
assert.deepEqual(errors,[]);
console.log('PASS a picked file that stops partway is named as a damaged copy on both surfaces, in EN and HI');
});
