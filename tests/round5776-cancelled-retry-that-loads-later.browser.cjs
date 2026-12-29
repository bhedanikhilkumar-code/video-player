const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5776: cancelling a retry does not abort the request, so the media can still arrive after
// the cancel. The card kept "Retry cancelled. The source stays paused." while the source was in
// fact loaded and ready - a false claim about the thing on screen. It now says both, in order.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-cancel5776-'));
const f=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
const CANCELLED='Retry cancelled. The source stays paused.';
const LATER='Retry cancelled, and the source has since loaded. Press Play when ready.';
let n=0;
await c.route('**/__late5776.mp4',async r=>{ n++; if(n===1) return r.fulfill({status:500,body:''}); await new Promise(x=>setTimeout(x,4000)); return r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}); });
const cardText=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent.trim());
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__late5776.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:15000});
await p.waitForTimeout(400);
await p.evaluate(()=>{document.getElementById('recoveryRetry346').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').dataset.retrystate==='pending',null,{timeout:5000});
await p.evaluate(()=>{const c=document.getElementById('recoveryCancel346');if(c&&!c.hidden)c.click();});
await p.waitForTimeout(400);
assert.equal(await cardText(),await T(CANCELLED),'the cancel is reported first ('+JSON.stringify(await cardText())+')');
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:20000});
await p.waitForTimeout(700);
const after=await cardText();
assert.equal(after,await T(LATER),'once the source has loaded the card says so, after the cancel ('+JSON.stringify(after)+')');
assert.ok(after.indexOf('stays paused')<0,'it no longer says the source stays paused while it is loaded');
assert.equal(await msg(),await T(LATER),'and the status line agrees ('+JSON.stringify(await msg())+')');
assert.deepEqual(errors,[]);
console.log('PASS a cancelled retry that loads later says both, in order');
});
