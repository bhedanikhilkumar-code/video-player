const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8623: when the ten second link-wait warning is taken back because the media arrived, the line it
// leaves behind has to belong to what is on screen. It restored the default local-file hint instead, so a
// direct link that answered after ten seconds sat ready under "Select one or more local files. Notification
// and lock-screen controls are local-file only..." - advice about files for a link - while the recovery card
// directly above it said "Ready to play". Two surfaces describing one state, and the lower one wrong.
// States driven: a link that never sends anything (the warning itself, both surfaces agreeing); a second link
// chosen while the warning is counting (the timer must follow the person, not the link it was armed for); and
// a link that answers after the warning has already fired (the line it leaves behind).
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8623-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/hang.mp4',async()=>{await new Promise(()=>{});});
await c.route('**/slow.mp4',async r=>{await new Promise(res=>setTimeout(res,13000));r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf});});
await c.route('**/cut.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
const st=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {src:(v.currentSrc||v.src||'').split('/').pop(),wait:v.dataset.linkwait5560,
    line:(document.getElementById('lpSessionMsg')||{}).textContent||'',
    msg:document.getElementById('recoveryMsg346').textContent.trim(),
    pos:document.getElementById('recoveryPosition346').textContent.trim(),
    t:Math.round((v.currentTime||0)*10)/10,rs:v.readyState,err:v.error?v.error.code:null};});
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
// 1. a link that never sends anything: the warning names the wait on both surfaces
await p.evaluate(()=>window.vpPlayUrl('https://q.test/hang.mp4'));
await p.waitForTimeout(11500);
const hung=await st();
assert.equal(hung.wait,'no-media','the watchdog has said the link sent nothing');
assert.match(hung.line,/has not sent any media yet/,'the player line names the wait ('+hung.line+')');
assert.match(hung.msg,/has not sent any media yet/,'and the card agrees ('+hung.msg+')');
// 2. a second link chosen during the wait: the timer follows the person, not the link it was armed for
await p.evaluate(()=>window.vpPlayUrl('https://q.test/cut.mp4'));
await p.waitForTimeout(1200);
const swapped=await st();
assert.equal(swapped.wait,'none','the wait state belongs to the link that left ('+swapped.wait+')');
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(600);
const cut=await st();
assert.match(cut.line,/stopped partway/,'the new link gets its own failure line, not the old wait warning ('+cut.line+')');
// 3. a link that answers after the warning: the line left behind belongs to the link on screen
await p.evaluate(()=>window.vpPlayUrl('https://q.test/slow.mp4'));
await p.waitForTimeout(10500);
const warned=await st();
assert.equal(warned.wait,'no-media','the slow link is warned about too');
assert.match(warned.line,/has not sent any media yet/,'and its line says so ('+warned.line+')');
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=1,null,{timeout:15000});
await p.waitForTimeout(600);
const arrived=await st();
assert.equal(arrived.wait,'none','the wait state is cleared when the media arrives');
assert.doesNotMatch(arrived.line,/Select one or more local files/,'a direct link is not told to select local files ('+arrived.line+')');
assert.match(arrived.line,/Ready to play|Playing this link/,'the line belongs to the link that arrived ('+arrived.line+')');
assert.match(arrived.msg,/Ready to play|Playing this source/,'and the card agrees with it ('+arrived.msg+')');
assert.ok(arrived.rs>=1,'with the media actually loaded ('+arrived.rs+')');
console.log('round 8623 ok, console errors:',errors.length);
});
