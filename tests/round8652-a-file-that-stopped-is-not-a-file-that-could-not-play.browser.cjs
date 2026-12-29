const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8652: a local file that stopped partway is not a file that could not be played. 5562 made that distinction for
// links and 8605 for queued links; the browser reports the same media error for a link that dropped and a file whose
// bytes went away, so the error cannot tell them apart - the fact the player records (that this source played) can, and
// for a file the format line was still raised: "This file could not be played. It may be damaged, or in a format this
// browser cannot open." one line above "This file stopped partway. It looks damaged or incomplete, so try another
// copy." Two surfaces, one event, and the louder one denied playback that had already happened.
// Driven: a real mp4 truncated on disk, played, then stopped by the browser; and an undecodable file as the control.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8652-'));
const full=path.join(dir,'full.mp4'), cut=path.join(dir,'cut.mp4'), junk=path.join(dir,'junk.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15:duration=10','-f','lavfi','-i','sine=frequency=440:duration=10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',full]);
const buf=fs.readFileSync(full);
fs.writeFileSync(cut,buf.subarray(0,Math.floor(buf.length*0.55)));
fs.writeFileSync(junk,Buffer.alloc(40000,3));
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const v=document.getElementById('lpVideo');
  return {session:t('lpSessionMsg'),fileErr:t('lpFileErr'),cardMsg:t('recoveryMsg346'),cardPos:t('recoveryPosition346'),
    err:v.error?v.error.code:null,hasplayed:v.dataset.hasplayed||null,
    rows:[...document.querySelectorAll('#lpQueue li')].map(li=>({mark:!!li.querySelector('.file-fail'),name:(li.querySelector('.file-name')||{}).textContent||''}))};
});
// 1. A file that plays and then loses its bytes.
await p.setInputFiles('#lpFile',[cut]);
await p.waitForTimeout(1200);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(900);
const stopped=await st();
assert.equal(stopped.err,3,'the file really stopped with a media error ('+stopped.err+')');
assert.equal(stopped.hasplayed,'yes','and it really played first ('+stopped.hasplayed+')');
assert.match(stopped.session,/stopped partway/,'the line says it stopped partway ('+stopped.session+')');
assert.match(stopped.cardMsg,/stopped partway/,'and so does the card ('+stopped.cardMsg+')');
assert.doesNotMatch(stopped.fileErr,/could not be played/,'the format line does not deny playback that happened ('+stopped.fileErr+')');
assert.equal(stopped.rows[0].mark,true,'the row keeps its failure mark ('+stopped.rows[0].name+')');
// 2. A file that never played is still a format problem, and still says so.
await p.setInputFiles('#lpFile',[]);
await p.waitForTimeout(150);
await p.setInputFiles('#lpFile',[junk]);
await p.waitForTimeout(1500);
const broken=await st();
assert.equal(broken.hasplayed,'no','the second file never played ('+broken.hasplayed+')');
assert.match(broken.fileErr,/could not be played/,'a file that never played still gets the format line ('+broken.fileErr+')');
console.log('round 8652 ok, console errors:',errors.length);
});
