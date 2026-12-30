const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5594-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.

// A failed source opens the recovery card (round 5589). If the user then closes it, the card
// must stay closed: a repaint - a language switch here - put it back, so closing it did nothing.
// Round 5594.
await c.route('**/__fail5594.mp4',r=>r.fulfill({status:500,body:''}));
const cardOpen=()=>p.evaluate(()=>document.getElementById('localRecovery346').open);
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__fail5594.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(400);
assert.equal(await cardOpen(),true,'the failure opens the card');
await p.evaluate(()=>{document.getElementById('localRecovery346').open=false;});
await p.waitForTimeout(200);
assert.equal(await cardOpen(),false,'the user can close it');
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
assert.equal(await cardOpen(),false,'a repaint does not reopen a card the user closed');
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='gu'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
assert.equal(await cardOpen(),false,'still closed after more repaints');
// a retry that fails again is a new failure, so it opens the card
await p.evaluate(()=>{document.getElementById('recoveryRetry346').click();});
await p.waitForFunction(()=>document.getElementById('localRecovery346').open===true,null,{timeout:15000});
assert.equal(await cardOpen(),true,'a retry that fails again opens it');
// the user can close it while a retry is in flight, and a repaint does not reopen it
await p.evaluate(()=>{const b=document.getElementById('localRecovery346');window.__opens=0;new MutationObserver(()=>{if(b.open)window.__opens++;}).observe(b,{attributes:true,attributeFilter:['open']});b.open=false;});
await p.waitForTimeout(1500);
assert.equal(await cardOpen(),false,'and the user can close that too, countdown running');
await p.evaluate(()=>{document.getElementById('recoveryCancel346').click();});
await p.waitForTimeout(300);
await p.evaluate(()=>{document.getElementById('localRecovery346').open=false;});
await p.waitForTimeout(1500);
assert.equal(await cardOpen(),false,'and stays closed after the retry is cancelled');
assert.deepEqual(errors,[]);
console.log('PASS a closed recovery card stays closed across repaints and opens again on a new failure');
});
