// Round 6103 fix (w2): a saved "3:12 of 10:00" on the recent-files row is itself a record that the file
// was watched, and the replay heat map is another one. Private viewing now keeps neither, so the promise
// "does not record what you watch" is true in the strict sense. The hint says so, in all three languages.
// Round 8216: this test read /tmp/fix6103.mp4, a file another lane's test created, so it failed with
// ENOENT whenever it ran on its own - the same always-red shape round 8209 fixed in round6102, and the
// same cost: a red neighbour that would one day hide a real failure. It makes its own clip now, in a
// directory it owns.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,errors})=>{
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-priv6103-'));
const clipFile=(name)=>{const f=path.join(dir,name);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=10:duration=20','-c:v','libx264','-preset','ultrafast','-crf','45','-movflags','+faststart','-y',f]);return f;};
const privateClip=clipFile('fix6103.mp4'), publicClip=clipFile('fix6104.mp4');
const store=k=>p.evaluate(key=>localStorage.getItem(key)||'',k);
const setPrivate=async on=>{ await p.evaluate(v=>{const b=document.getElementById('privChk'); if(b&&b.checked!==v) b.click();},on); await p.waitForTimeout(250); };
const play=async file=>{ await p.setInputFiles('#lpFile',file); await p.waitForTimeout(1500);
  await p.evaluate(()=>{const v=document.getElementById('lpVideo');const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});});
  await p.waitForTimeout(1200);
  // Round 8216: a position under five seconds is not stored any more (round 8215), so the clip is long and
  // the play head is moved past the floor - otherwise this test would prove nothing about the remembered
  // place, only that a one-second position is refused.
  await p.evaluate(()=>{const v=document.getElementById('lpVideo'); if (v && isFinite(v.duration) && v.duration > 16) v.currentTime = 6;});
  await p.waitForTimeout(500);
  await p.evaluate(()=>document.getElementById('lpVideo').pause()); await p.waitForTimeout(600); };
await setPrivate(true);
await play(privateClip);
assert.equal((await store('vp-lp-pos.v1')).indexOf('fix6103.mp4'),-1,'a private session keeps no place for the file');
assert.equal((await store('vp-hot288.v1')).indexOf('fix6103.mp4'),-1,'and no replay map for it');
assert.equal((await store('vp-lphist.v1')).indexOf('fix6103.mp4'),-1,'and no history row for it');
const hint=await p.evaluate(()=>document.getElementById('privHint').textContent.trim());
assert.match(hint,/does not remember where you stopped/,'the hint says the place is not kept: '+hint);
const key="Private viewing is on: videos you open are not added to Recently watched, Continue watching or Watch stats until you turn it off. Favourites, queue and Watch later still work. A file you open here does not remember where you stopped.";
const hi=await p.evaluate(k=>{window.__vpSetLangOnce('hi');return window.T(k);},key);
assert.match(hi,/यहाँ खोली गई फ़ाइल यह नहीं याद रखती/,'the Hindi hint carries the same clause: '+hi.slice(-60));
const gu=await p.evaluate(k=>{window.__vpSetLangOnce('gu');return window.T(k);},key);
assert.match(gu,/અહીં ખોલેલી ફાઇલ યાદ રાખતી નથી/,'the Gujarati hint carries the same clause: '+gu.slice(-60));
await setPrivate(false);
await play(publicClip);
const pos=await store('vp-lp-pos.v1');
assert.ok(pos.indexOf('fix6104.mp4')>=0,'with private viewing off the place is still remembered: '+pos);
assert.deepEqual(errors,[]);
console.log('PASS private viewing keeps no place, no replay map and no history, and the hint says so');});
