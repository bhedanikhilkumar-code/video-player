// Round 6075 fix (w2): the shift is filed under name + size + last-modified, but a copy of the same
// video whose timestamp moved (re-downloaded, re-saved, handed through a tool that stamps a new time)
// is still the same video - the exact key missed and the reader lost the correction. A single stored
// entry for the same name and size is now taken as this file's, and a save prunes the stale duplicate
// so one file keeps one entry and removing the subtitle really forgets it.
// The file here is built inside the page with a fixed lastModified, because setInputFiles stamps a new
// timestamp on every call and would never prove that the same file finds its own correction.
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
require('./round538-harness.cjs')(async({p,boot,errors})=>{
const sub=fs.readFileSync('tests/f6-sync.vtt');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp6075-'));
const mp4=path.join(dir,'c.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=8','-t','2','-c:v','libx264','-preset','ultrafast','-crf','45','-y',mp4]);
const bytes=[...fs.readFileSync(mp4)];
const MTIME=1700000000000;
const openFile=async(mtime)=>{await p.evaluate(({bytes,mtime})=>{
  const f=new File([new Uint8Array(bytes)],'clip.mp4',{type:'video/mp4',lastModified:mtime});
  const dt=new DataTransfer();dt.items.add(f);
  const inp=document.getElementById('lpFile');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));},{bytes,mtime});
  await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2,null,{timeout:20000});};
const loadSub=async()=>{await p.locator('#lpSubFile').setInputFiles({name:'subs.vtt',mimeType:'text/vtt',buffer:sub});await p.waitForTimeout(600);};
const val=()=>p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent.trim());
await openFile(MTIME); await loadSub();
assert.match(await val(),/^0\.0/,'a fresh file starts at zero');
await p.locator('#lpSubPlus05').click(); await p.locator('#lpSubPlus05').click();
await p.waitForTimeout(300);
assert.match(await val(),/1\.0/,'the shift is set');
// same file, same identity, after a reload
await boot(); await openFile(MTIME); await loadSub();
assert.match(await val(),/1\.0/,`the same file finds its own shift after a reload, got ${await val()}`);
// same file, timestamp moved by a re-download: still the same video
await boot(); await openFile(MTIME+60000); await loadSub();
assert.match(await val(),/1\.0/,`a re-stamped copy of the same video keeps the shift, got ${await val()}`);
// removing the subtitle forgets it for good
await p.locator('#lpSubRm5958').click(); await p.waitForTimeout(500);
assert.match(await val(),/^0\.0/,'removing the subtitle clears the row');
await boot(); await openFile(MTIME); await loadSub();
assert.match(await val(),/^0\.0/,`and the shift is gone for that file, got ${await val()}`);
const store=await p.evaluate(()=>JSON.parse(localStorage.getItem('vp-suboff.v1')||'{}'));
assert.equal(Object.keys(store).length,0,`no stale entry is left behind: ${JSON.stringify(store)}`);
assert.deepEqual(errors,[]);
fs.rmSync(dir,{recursive:true,force:true});
console.log('PASS the same video finds its shift, a re-stamped copy keeps it, and removing forgets it');});
