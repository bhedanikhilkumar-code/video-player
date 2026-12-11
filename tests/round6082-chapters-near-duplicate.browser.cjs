// Round 6082 fix (w2): a typed chapter line within two seconds of a chapter the file already had
// was dropped silently - a pasted list of ten could land six chapters and say "Added 6 chapters."
// as if the other four had never been there. Those lines are counted and reported now, like the
// lines past the end and the ones over the twenty-chapter cap.
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
require('./round538-harness.cjs')(async({p,errors})=>{
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp6082-'));
const mp4=path.join(dir,'a.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=8','-t','60','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',mp4]);
const bytes=[...fs.readFileSync(mp4)];
await p.evaluate(({bytes})=>{
  const f=new File([new Uint8Array(bytes)],'a.mp4',{type:'video/mp4',lastModified:1700000000000});
  const dt=new DataTransfer();dt.items.add(f);
  const inp=document.getElementById('lpFile');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));},{bytes});
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2,null,{timeout:20000});
await p.waitForTimeout(400);
await p.evaluate(()=>{const b=document.getElementById('lpChPasteBox'); if(b) b.open=true;});
await p.fill('#lpChPasteText','0:05 Intro\n0:06 Nearly the same spot');
await p.click('#lpChPasteAdd');
await p.waitForTimeout(400);
const msg=await p.evaluate(()=>document.getElementById('lpChPasteMsg').textContent);
const rows=await p.evaluate(()=>document.querySelectorAll('#lpChList li').length);
assert.equal(rows,1,'only one chapter lands');
assert.match(msg,/Added 1 chapter\./,'the message still says what landed');
assert.match(msg,/1 skipped: too close to a chapter you already have\./,'and says the near-duplicate was dropped');
assert.deepEqual(errors,[]);
console.log('PASS a chapter dropped for sitting on top of another is reported, not swallowed');});
