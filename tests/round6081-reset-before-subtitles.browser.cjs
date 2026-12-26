// Round 6081 fix (w2): with a video open and no subtitle file, the Reset chip in the subtitle sync
// row deleted the shift saved for that video and said "Load a subtitle file first, then adjust." -
// the user was told nothing happened while their earlier correction was thrown away. Reset now
// refuses, like the step chips, and leaves the saved shift in place until subtitles are loaded.
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
require('./round538-harness.cjs')(async({p,errors})=>{
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp6081-'));
const mp4=path.join(dir,'a.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=8','-t','3','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',mp4]);
const bytes=[...fs.readFileSync(mp4)];
const KEY='a.mp4|'+bytes.length+'|1700000000000';
await p.evaluate(k=>localStorage.setItem('vp-suboff.v1',JSON.stringify({[k]:-0.5})),KEY);
await p.evaluate(({bytes})=>{
  const f=new File([new Uint8Array(bytes)],'a.mp4',{type:'video/mp4',lastModified:1700000000000});
  const dt=new DataTransfer();dt.items.add(f);
  const inp=document.getElementById('lpFile');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));},{bytes});
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2,null,{timeout:20000});
await p.waitForTimeout(400);
const st=()=>p.evaluate(()=>({val:document.getElementById('lpSubSyncVal').textContent,msg:document.getElementById('lpSubSyncMsg').textContent,store:localStorage.getItem('vp-suboff.v1')||''}));
await p.evaluate(()=>document.getElementById('lpSubSyncReset').click());
await p.waitForTimeout(400);
const after=await st();
assert.match(after.store,/-0\.5/,'Reset with no subtitle file leaves the saved shift alone');
assert.match(after.msg,/Load a subtitle file first/,'and says why');
assert.equal(after.val,'0.0 s','the readout stays where it was');
await p.locator('#lpSubFile').setInputFiles(path.join(__dirname,'f6-sync.vtt'));
await p.waitForTimeout(1000);
await p.evaluate(()=>document.getElementById('lpSubSyncReset').click());
await p.waitForTimeout(400);
const loaded=await st();
assert.equal(loaded.val,'0.0 s','Reset still puts the readout back to zero with subtitles loaded');
assert.doesNotMatch(loaded.store,/-0\.5/,'and forgets the shift for this video');
assert.deepEqual(errors,[]);
console.log('PASS Reset keeps a saved shift while no subtitles are loaded, and still clears it after');});
