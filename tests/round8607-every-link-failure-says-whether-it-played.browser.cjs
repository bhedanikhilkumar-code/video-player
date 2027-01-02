const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8607: round 8605 gave the queue card and the player line a played/never-played split, and this pins
// it across every way a queued link fails, so the split cannot quietly flatten back to one sentence. Four
// states - a 404, a page served where a video was expected, a zero-byte response, and a response cut off
// mid-play - checked on both surfaces at once, because the defect 8605 fixed was the two of them disagreeing.
// Also pinned here: the file-format region stays out of a link's failure (round 8604), so a link is never
// told its file may be damaged or in a format the browser cannot open.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8607-'));
const long=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15:duration=10','-f','lavfi','-i','sine=frequency=440:duration=10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',long]);
const buf=fs.readFileSync(long);
await c.route('**/gone.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'<html>nope</html>'}));
await c.route('**/page.mp4',r=>r.fulfill({status:200,headers:{'content-type':'text/html'},body:'<html>a page</html>'}));
await c.route('**/nothing.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4'},body:''}));
await c.route('**/cut.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(400);};
const read=()=>p.evaluate(()=>({queue:document.getElementById('mediaQueueMsg347').textContent.trim(),
  line:document.getElementById('lpSessionMsg').textContent.trim(),
  recovery:document.getElementById('mediaQueueRecoveryMsg349').textContent.trim(),
  fileErr:document.getElementById('lpFileErr').hidden,
  code:document.getElementById('lpVideo').error?document.getElementById('lpVideo').error.code:null,
  played:document.getElementById('lpVideo').dataset.hasplayed||null}));
const fail=async(name)=>{
  await p.evaluate(()=>document.getElementById('mediaQueueClear347').click());await p.waitForTimeout(300);
  await add('https://m.test/'+name);
  await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
  if(name==='cut.mp4'){await p.waitForTimeout(900);await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});}
  await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
  await p.waitForTimeout(400);
  return read();
};
for(const name of ['gone.mp4','page.mp4']){
  const s=await fail(name);
  assert.equal(s.played,'no',name+' never played');
  assert.match(s.queue,/could not play/,'the queue card says a link that never played could not play ('+name+': '+s.queue+')');
  assert.match(s.line,/could not play/,'and the player line agrees ('+name+': '+s.line+')');
  assert.doesNotMatch(s.queue,/stopped partway/,'neither surface claims it stopped partway ('+name+')');
  assert.equal(s.fileErr,true,'and no file-format line is put under a link ('+name+')');
}
// A zero-byte response is the one never-played failure that is not "could not play": round 8608 gives it
// its own wording on both surfaces, because an empty source is not a format problem or a wrong address.
const nothing=await fail('nothing.mp4');
assert.equal(nothing.played,'no','the empty link never played');
assert.match(nothing.queue,/came back empty \(0 bytes\)/,'the queue card says it came back empty ('+nothing.queue+')');
assert.match(nothing.line,/came back empty \(0 bytes\)/,'and so does the player line ('+nothing.line+')');
assert.doesNotMatch(nothing.queue,/could not play/,'neither calls an empty response a link that could not play');
assert.equal(nothing.fileErr,true,'and no file-format line is put under it');
const cut=await fail('cut.mp4');
assert.equal(cut.played,'yes','the cut link played before it failed');
assert.match(cut.queue,/stopped partway/,'the queue card says it stopped partway ('+cut.queue+')');
assert.match(cut.line,/stopped partway/,'and so does the player line ('+cut.line+')');
assert.doesNotMatch(cut.queue,/could not play/,'neither denies the playback that happened');
assert.doesNotMatch(cut.line,/could not play/,'on either surface');
assert.equal(cut.fileErr,true,'and the file-format line stays out of it');
assert.match(cut.recovery,/Recovery waits|Next media link/,'the recovery card speaks about recovery, not about whether it played ('+cut.recovery+')');
console.log('round 8607 ok, console errors:',errors.length);
});
