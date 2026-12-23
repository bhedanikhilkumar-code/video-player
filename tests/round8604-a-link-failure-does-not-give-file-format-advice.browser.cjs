const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8604: the card's error region says a file "could not be played. It may be damaged, or in a format
// this browser cannot open" - advice for a file the person chose. Round 5551 already made the status line
// speak in the link's own terms, because a person who opened a link did not encode it and cannot re-encode
// it, and this region went on saying the file sentence underneath: a link that played for five seconds and
// then lost its transfer was told, one line above "This link stopped partway", that it could not be played
// at all. A link's failure is said on the status line; a file keeps the format advice it can act on.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8604-'));
const clip=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15:duration=10','-f','lavfi','-i','sine=frequency=440:duration=10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',clip]);
const buf=fs.readFileSync(clip);
await c.route('**/gone.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'<html>not found</html>'}));
await c.route('**/stopped.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
const read=()=>p.evaluate(()=>{
  const el=document.getElementById('lpFileErr'), v=document.getElementById('lpVideo');
  return {shown:!!el&&!el.hidden, text:el?(el.textContent||'').trim():null,
    line:document.getElementById('lpSessionMsg').textContent.trim(),
    code:v.error?v.error.code:null, hasplayed:v.dataset.hasplayed||null, at:Math.round((v.currentTime||0)*10)/10};
});
// A link that never loads: the status line names it as a link, and the file-format advice is not for it.
await p.evaluate(()=>window.vpPlayUrl('https://links.test/gone.mp4'));
await p.waitForTimeout(2200);
const gone=await read();
assert.equal(gone.code,4,'the link really failed to load (media error '+gone.code+')');
assert.match(gone.line,/This link could not be played\. Check the address or try another link\./,'the status line speaks to a link ('+gone.line+')');
assert.equal(gone.shown,false,'and the region does not add format advice a link cannot act on ('+gone.text+')');
// A link that plays and then loses its transfer: the two surfaces must not contradict each other.
await p.evaluate(()=>window.vpPlayUrl('https://links.test/stopped.mp4'));
await p.waitForTimeout(1200);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error;},null,{timeout:20000});
await p.waitForTimeout(400);
const stopped=await read();
assert.equal(stopped.hasplayed,'yes','the link really played before it stopped (at '+stopped.at+'s)');
assert.match(stopped.line,/stopped partway/i,'the status line says it stopped partway ('+stopped.line+')');
assert.equal(stopped.shown,false,'so nothing on the card says it could not be played ('+stopped.text+')');
// A file the person chose keeps advice they can act on. Round 8660 split the file's own failures into the
// states the app can tell apart, and vp-fixtures' broken() writes the bytes "this is not a video" into an
// .mp4, so the true sentence for it is 5593's: it is not a video or audio file at all. The format advice
// stays for a real container the browser refuses (8669, covered by round5593). What this test holds is
// unchanged - a link is never told in a file's words.
await p.setInputFiles('#lpFile',fx.broken('broken.mp4'));
await p.waitForTimeout(2500);
const broken=await read();
assert.ok(broken.code,'the browser really could not decode the picked file (media error '+broken.code+')');
assert.equal(broken.shown,true,'a picked file still gets its own failure line');
assert.match(broken.text,/This file is not a video or audio file\. Choose a media file\./,'in the words for bytes that are not media ('+broken.text+')');
// And a file that plays clears it, as before.
await p.setInputFiles('#lpFile',fx.clip('good.mp4',20));
await p.waitForTimeout(2000);
assert.equal((await read()).shown,false,'the line clears on the next file that plays');
console.log('round 8604 ok, console errors:',errors.length);
});
