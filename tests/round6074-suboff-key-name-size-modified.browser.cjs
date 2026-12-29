// Round 6074 fix (w2): the subtitle shift was remembered under the file name alone, so two different
// videos sharing a name shared one correction - loading the second brought the first one's shift with
// it. The store now keys on name + size + last-modified, the identity the playback lane already uses.
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
require('./round538-harness.cjs')(async({p,errors})=>{
const sub=fs.readFileSync('tests/f6-sync.vtt');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp6074-'));
const make=(sec,name)=>{const f=path.join(dir,name+'.mp4');
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=10','-t',String(sec),'-c:v','libx264','-preset','ultrafast','-crf','40','-y',f]);
  return {name:'clip.mp4',mimeType:'video/mp4',buffer:fs.readFileSync(f)};};
const A=make(2,'a'),B=make(4,'b');
const loadFile=async(f)=>{await p.locator('#lpFile').setInputFiles(f);await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2,null,{timeout:20000});};
const loadSub=async()=>{await p.locator('#lpSubFile').setInputFiles({name:'subs.vtt',mimeType:'text/vtt',buffer:sub});await p.waitForTimeout(400);};
const store=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vp-suboff.v1')||'{}'));
const shown=()=>p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent);
await loadFile(A);
await loadSub();
await p.locator('#lpSubPlus05').click();
await p.locator('#lpSubPlus05').click();
await p.waitForTimeout(200);
assert.match(await shown(),/1\.0/,'the first file takes a one second shift');
const s1=await store();
const keys=Object.keys(s1);
assert.equal(keys.length,1,'one file, one remembered shift');
assert.match(keys[0],/^clip\.mp4\|/,`the shift is filed under the file name: ${keys[0]}`);
assert.match(keys[0],new RegExp('\\|'+A.buffer.length+'\\|'),'together with the file size');
assert.notEqual(keys[0],'clip.mp4','and not under the bare name any more');
// A different video that happens to share the name must not inherit that shift.
await loadFile(B);
await loadSub();
await p.waitForTimeout(400);
assert.doesNotMatch(await shown(),/1\.0/,`the second video starts at zero, not with the first one's shift (${await shown()})`);
const s2=await store();
assert.equal(Object.keys(s2).length,1,'and nothing new was filed for it');
assert.deepEqual(errors,[]);
fs.rmSync(dir,{recursive:true,force:true});
console.log('PASS the subtitle shift is filed per file identity, not per name');});
