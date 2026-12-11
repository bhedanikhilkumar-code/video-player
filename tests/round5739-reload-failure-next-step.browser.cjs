const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5739-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.









// A failed reload of a picked file used to end at "The reload failed. This source is still not
// playable." - no next step, though the usual case (a copy still being written) is fixed by
// choosing the file again. Round 5576 keeps Retry for exactly that case. Round 5739.
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const line=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const NEXT='The reload failed. This source is still not playable. Choose the file again once the copy has finished writing.';
fs.writeFileSync('/tmp/broken5739.mp4',Buffer.from([0,0,0,0x18,0x66,0x74,0x79,0x70,0x6d,0x70,0x34,0x32,0,0,0,0,1,2,3,4,5,6,7,8]));
await p.setInputFiles('#lpFile','/tmp/broken5739.mp4');
await p.waitForFunction(()=>/not supported|could not be decoded/i.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:15000});
await p.waitForTimeout(300);
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/reload failed/i.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:15000});
await p.waitForTimeout(400);
assert.equal(await card(),await p.evaluate(k=>T(k),NEXT),'the card gives the file its next step, got: '+await card());
assert.equal(await line(),await p.evaluate(k=>T(k),NEXT),'and the player line agrees');
await c.route('**/__fail5739.mp4',r=>r.fulfill({status:500,body:''}));
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__fail5739.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/reload failed/i.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:15000});
await p.waitForTimeout(400);
assert.equal(await card(),await p.evaluate(k=>T(k),'The reload failed. This source is still not playable.'),'a link keeps the shorter line, got: '+await card());
assert.deepEqual(errors,[]);
console.log('PASS a failed reload of a file says to choose the file again, a link does not');
});
