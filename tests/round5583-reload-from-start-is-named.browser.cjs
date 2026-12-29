const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5583-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.

// A link that stops partway and is then retried: the card says it reloads at the last good
// position. A host that allows range requests really does, and the line says only that it
// reloaded. A host that does not clamps the jump to 0:00, and the line used to say the same
// "Source reloaded" anyway; it now says the source came back from the start. Round 5583.
const OK='Source reloaded. Press Play when ready.';
const START='Source reloaded from the start. This source would not jump back to where it stopped. Press Play when ready.';
const mode={range:false};
await c.route('**/__part5583.mp4',r=>{
  const h=r.request().headers().range;
  if(mode.range&&h){const m=/bytes=(\d+)-/.exec(h),st=m?+m[1]:0;const body=part.slice(st);
    return r.fulfill({status:206,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+st+'-'+(full.length-1)+'/'+full.length,'Content-Length':String(full.length-st)},body});}
  r.fulfill({status:200,contentType:'video/mp4',headers:{'Content-Length':String(full.length)},body:part});
});
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const panel=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
async function dropAndRetry(){
  await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__part5583.mp4';document.getElementById('lpLinkGo303').click();});
  await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
  await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
  await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error&&v.error.code===3&&v.currentTime>1;},null,{timeout:15000});
  await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
  await p.waitForFunction(()=>/reloaded/.test(document.getElementById('lpSessionMsg').textContent),null,{timeout:15000});
  return p.evaluate(()=>document.getElementById('lpVideo').currentTime);
}
// host without range support
let ct=await dropAndRetry();
assert.ok(ct<1,'the jump back did not hold on a host without range support ('+ct+')');
assert.equal(await msg(),await T(START),'the player line says it came back from the start');
assert.equal(await panel(),await T(START),'and so does the card');
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
assert.equal(await msg(),await T(START),'the line follows the language switch');
assert.notEqual(await msg(),START,'and is no longer English');
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='gu'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>document.getElementById('lpVideo').currentTime>0.3);
assert.ok((await msg()).indexOf('reloaded')<0,'the line steps aside once playback moves on ('+JSON.stringify(await msg())+')');
// host with range support: the position holds and the plain line stays
await c.route('**/__whole5583.mp4',r=>{
  const h=r.request().headers().range;
  if(h){const m=/bytes=(\d+)-(\d*)/.exec(h),st=+m[1],en=m[2]?+m[2]:full.length-1;
    return r.fulfill({status:206,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+st+'-'+en+'/'+full.length},body:full.slice(st,en+1)});}
  r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full});
});
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__whole5583.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>document.getElementById('lpVideo').currentTime>2,null,{timeout:15000});
await p.evaluate(()=>document.getElementById('lpVideo').pause());
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/reloaded/.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:15000});
ct=await p.evaluate(()=>document.getElementById('lpVideo').currentTime);
assert.ok(ct>1,'with range support the retry returns to where it was ('+ct+')');
assert.equal(await panel(),await T(OK),'and the card says the plain reloaded line');
assert.deepEqual(errors,[]);
console.log('PASS a retry that could not return to the stopped position says it came back from the start');
});
