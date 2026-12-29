const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5595-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.


// A source that has never played has no last good position. The card printed
// "Last good position: 0:00" for one, which reads as a resume point that does not exist.
// Round 5595.
await c.route('**/__fail5595.mp4',r=>r.fulfill({status:500,body:''}));
const posText=()=>p.locator('#recoveryPosition346').evaluate(e=>e.textContent);
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__fail5595.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(500);
const never=await posText();
assert.ok(!/0:00/.test(never),'a source that never played does not claim a 0:00 position, got: '+never);
assert.ok(/not played/i.test(never),'the card says the source has not played, got: '+never);
// and it follows the language switch
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
assert.ok(!/not played/i.test(await posText()),'the line follows the language switch');
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='gu'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
// a source that played and then stopped partway keeps its position line
await c.route('**/__part5595.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Content-Length':String(full.length)},body:part}));
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__part5595.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error&&v.currentTime>1;},null,{timeout:15000});
await p.waitForTimeout(400);
const played=await posText();
assert.ok(/0:0[1-9]/.test(played),'a source that played and then stopped partway still shows where it was, got: '+played);
assert.deepEqual(errors,[]);
console.log('PASS a source that never played does not claim a last good position, and one that played keeps it');
});
