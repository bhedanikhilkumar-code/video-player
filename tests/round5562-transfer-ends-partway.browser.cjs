const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5562-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.
await c.route('**/__part5562.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Content-Length':String(full.length)},body:part}));
await c.route('**/__whole5562.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',body:full}));
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const panel=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__part5562.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error&&v.error.code===3&&v.currentTime>1;},null,{timeout:15000});
const played=await p.evaluate(()=>document.getElementById('lpVideo').currentTime);
assert.ok(played>1,'the clip really played before it stopped ('+played+')');
assert.equal(await msg(),await T(LINKSTOP),'a link that stops partway says it stopped, not that it could not be played');
assert.ok((await msg()).indexOf('could not be played')<0,'the old "could not be played" line is gone');
assert.equal(await panel(),await T(PANELSTOP),'the recovery panel names the stop instead of a decode failure');
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
assert.equal(await msg(),await T(LINKSTOP),'the stop line follows the language switch');
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='gu'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
// The whole file over the same route plays through and is never called a stop.
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__whole5562.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>document.getElementById('lpVideo').ended,null,{timeout:20000});
assert.ok((await msg()).indexOf('stopped partway')<0,'a clip that plays to the end is not called a stop ('+JSON.stringify(await msg())+')');
assert.deepEqual(errors,[]);
console.log('PASS a transfer that ends partway is named as a stop on both surfaces, follows EN HI GU, and a whole file is left alone');
});
