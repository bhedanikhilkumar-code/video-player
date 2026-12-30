// Round 6102 fix (w2): Private viewing says it does not record what you watch, and it skipped every
// link video - but a file opened from this device still landed in the Recommended shelf's history
// (vp-lphist.v1), which is the list of what you played here. A private session leaves no row there now.
// Round 8209: this test read /tmp/fix6099.mp4 and /tmp/fix6102.mp4, files another lane's test created, so it failed
// with ENOENT whenever it ran on its own - an always-red test in the neighbour sweep that would one day hide a real
// failure. It makes its own two clips now, in a directory it owns.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,errors})=>{
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-priv6102-'));
const clip=(name)=>{const f=path.join(dir,name);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=10:duration=1','-c:v','libx264','-preset','ultrafast','-crf','45','-movflags','+faststart','-y',f]);return f;};
const privateClip=clip('fix6099.mp4'), publicClip=clip('fix6102.mp4');
const hist=()=>p.evaluate(()=>localStorage.getItem('vp-lphist.v1'));
const setPrivate=async on=>{ await p.evaluate(v=>{const b=document.getElementById('privChk'); if(b&&b.checked!==v) b.click();},on); await p.waitForTimeout(250); };
await setPrivate(true);
assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('vp-private')),true,'private viewing is on');
await p.setInputFiles('#lpFile',privateClip); await p.waitForTimeout(1900);
assert.equal(await hist(),null,'a private session leaves no row in the file history');
await setPrivate(false);
assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('vp-private')),false);
await p.setInputFiles('#lpFile',publicClip); await p.waitForTimeout(1900);
const after=await hist();
assert.ok(after && after.indexOf('fix6102.mp4')>=0,'with private viewing off the history still records the file: '+after);
assert.deepEqual(errors,[]);
console.log('PASS private viewing leaves no file history, and the history still works when it is off');});
