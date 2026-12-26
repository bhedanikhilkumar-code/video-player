const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5786: after ten seconds of silence a link says "Check the address, then retry this
// source." - but the Retry button lives in the recovery card and the card stayed closed, so the
// advice pointed at a control the user could not see. Round 5594 opens the card for a failed
// load; the link-wait warning was left behind.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-open5786-'));
const f=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__stall5786.mp4',r=>{});
await c.route('**/__ok5786.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const state=()=>p.evaluate(()=>{const d=document.getElementById('localRecovery346');const v=document.getElementById('lpVideo');
 return {open:d?d.open:null,card:document.getElementById('recoveryMsg346').textContent.trim(),lw:v.dataset.linkwait5560,retryDisabled:(document.getElementById('recoveryRetry346')||{}).disabled};});
const T=k=>p.evaluate(k=>T(k),k);
const WARN='This link has not sent any media yet. The host may be slow or blocking it. Check the address, then retry this source.';
// 1. a link that never answers
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__stall5786.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').dataset.linkwait5560==='no-media',null,{timeout:20000});
await p.waitForTimeout(500);
const a=await state();
assert.equal(a.card,await T(WARN),'the card carries the warning ('+JSON.stringify(a.card)+')');
assert.equal(a.open,true,'the card is open so the Retry it names is visible');
assert.equal(a.retryDisabled,false,'and Retry is available');
// 2. a link that answers must not open the card
await p.evaluate(()=>{document.getElementById('localRecovery346').open=false;});
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__ok5786.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:20000});
await p.waitForTimeout(700);
assert.equal((await state()).open,false,'a link that answers leaves the card closed');
assert.deepEqual(errors,[]);
console.log('PASS the link-wait warning opens the recovery card');
});
