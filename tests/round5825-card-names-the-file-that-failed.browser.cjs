const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5825: the recovery card names the source it would reload, and a picked file that fails after
// another file was open must be named as itself. The name comes from the player's file-name attribute,
// which a previous file also sets - if that were only written on a successful load, the card would
// offer to reload the second file while calling it the first one's name.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-name5825-'));
const good=path.join(dir,'first-clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=3','-f','lavfi','-i','sine=frequency=440:duration=3','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',good]);
const bad=path.join(dir,'second-broken.mp4');
fs.writeFileSync(bad,'this is not a video at all, just text pretending to be one\n');
const card=()=>p.evaluate(()=>document.getElementById('recoverySource346').textContent.trim());
await p.setInputFiles('#lpFile',[good]);
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:15000});
await p.waitForTimeout(400);
assert.equal(await card(),'first-clip.mp4','the card names the file that is open');
await p.setInputFiles('#lpFile',[bad]);
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error;},null,{timeout:15000});
await p.waitForTimeout(600);
assert.equal(await card(),'second-broken.mp4','the card names the file that failed, not the one before it');
const msg=await p.evaluate(()=>document.getElementById('recoveryMsg346').textContent.trim());
assert.match(msg,/not a video or audio file/,'the card says what is wrong with this file ('+msg+')');
});
