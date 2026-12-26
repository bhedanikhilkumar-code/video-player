const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5737-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.








// A file whose own bytes are not media keeps its Retry (round 5576: a half-written copy can still
// finish on disk), but pressing it must not replace the "choose a media file" advice with "The
// reload failed", which tells the user nothing about what to do. Round 5737.
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const retryDisabled=()=>p.evaluate(()=>document.getElementById('recoveryRetry346').disabled);
const NOTE='This file is not a video or audio file. Choose a media file.';
fs.writeFileSync('/tmp/junk5737.mp4',Buffer.from(new Uint8Array([1,2,3,4,5,6,7,8])));
await p.setInputFiles('#lpFile','/tmp/junk5737.mp4');
await p.waitForFunction(()=>/not a video or audio file/i.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:15000});
await p.waitForTimeout(300);
assert.equal(await card(),await p.evaluate(k=>T(k),NOTE),'the card names what is wrong');
assert.equal(await retryDisabled(),false,'Retry is still offered for a file with bytes');
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(2500);
assert.equal(await card(),await p.evaluate(k=>T(k),NOTE),'a failed reload keeps the advice instead of saying only that it failed, got: '+await card());
assert.ok(!/reload failed/i.test(await card()),'and does not fall back to the bare reload line');
assert.deepEqual(errors,[]);
console.log('PASS a failed reload of a non-media file keeps the choose-a-media-file advice');
});
