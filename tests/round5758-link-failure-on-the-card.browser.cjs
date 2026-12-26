const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5758-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.














// A direct link that fails was described on the card with the picked-file wording - "This source or
// format is not supported here" - while the player's own line said the link could not be played.
// Round 5549/5551 settled link-versus-file on the line; the card follows for a link.
// Round 5758.
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const LINK='This link could not be played. The host may also block playback on other sites. Check the address, then retry this source.';
await c.route('**/__fail5758.mp4',r=>r.fulfill({status:500,body:''}));
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__fail5758.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(500);
assert.equal(await card(),await p.evaluate(k=>T(k),LINK),'a link failure is described as a link, got: '+await card());
assert.ok(!/format is not supported/i.test(await card()),'and the format is not blamed first');
fs.writeFileSync('/tmp/broken5758.mp4',Buffer.from([0,0,0,0x18,0x66,0x74,0x79,0x70,0x6d,0x70,0x34,0x32,0,0,0,0,1,2,3,4,5,6,7,8]));
await p.setInputFiles('#lpFile','/tmp/broken5758.mp4');
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(500);
assert.ok(/not supported/i.test(await card()),'a picked file still gets the format wording, got: '+await card());
assert.ok(!/^This link/i.test(await card()),'and is not called a link');
assert.deepEqual(errors,[]);
console.log('PASS a link failure is described as a link on the card too');
});
