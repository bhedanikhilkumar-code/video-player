// Round 6080 fix (w2): with a video open but no subtitle file, pressing F6/F7 or the sync chips
// moved the readout and saved a correction for that video, while the line under it said "Load a
// subtitle file first, then adjust." - a shift the user could not see, stored to land on subtitles
// they had not picked yet. The row now stays at zero and stores nothing until a file is loaded.
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
require('./round538-harness.cjs')(async({p,errors})=>{
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp6080-'));
const mp4=path.join(dir,'a.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=8','-t','3','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',mp4]);
const bytes=[...fs.readFileSync(mp4)];
await p.evaluate(({bytes})=>{
  const f=new File([new Uint8Array(bytes)],'a.mp4',{type:'video/mp4',lastModified:1700000000000});
  const dt=new DataTransfer();dt.items.add(f);
  const inp=document.getElementById('lpFile');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));},{bytes});
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2,null,{timeout:20000});
// Round 16880 (w11): the language picker (#lp360) is a real modal and the player's keys are stopped while it is on
// screen, which is right - but this guard pressed F6 with the picker still up, so the answer it pins was never reached and
// the guard has been red on every tree. The picker is dismissed here the way a person dismisses it.
await p.evaluate(()=>{const b=document.querySelector('#lp360 .lp360-pick[data-lg="en"]');if(b&&b.getClientRects().length)b.click();});
await p.waitForTimeout(500);
const st=()=>p.evaluate(()=>({val:document.getElementById('lpSubSyncVal').textContent,msg:document.getElementById('lpSubSyncMsg').textContent,store:localStorage.getItem('vp-suboff.v1')||''}));
assert.equal((await st()).val,'0.0 s','the readout starts at zero');
await p.keyboard.press('F6');await p.waitForTimeout(400);
const after=await st();
assert.equal(after.val,'0.0 s','F6 with no subtitle file leaves the readout at zero');
// Round 16880 (w11): the refusal moved to a toast in round 13997, so the line under the row stays empty and the
// answer the person gets is "Subtitle timing needs a subtitle file." - this guard still asked for the old sentence.
const refused=await p.evaluate(()=>(document.getElementById('vpToast')||{}).textContent||'');
assert.match(refused,/Subtitle timing needs a subtitle file/,'and says the timing needs a subtitle file - got '+JSON.stringify(refused));
assert.doesNotMatch(after.store,/-0\.5/,'nothing is stored for a video with no subtitles');
await p.locator('#lpSubFile').setInputFiles(path.join(__dirname,'f6-sync.vtt'));
await p.waitForTimeout(1000);
await p.keyboard.press('F6');await p.waitForTimeout(400);
const loaded=await st();
assert.equal(loaded.val,'-0.5 s','with a subtitle file loaded the same key shifts as before');
assert.match(loaded.store,/-0\.5/,'and the shift is stored');
assert.deepEqual(errors,[]);
console.log('PASS the sync row refuses to move, and stores nothing, until subtitles are loaded');});
