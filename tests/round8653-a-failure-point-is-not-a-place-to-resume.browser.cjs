const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8653: a position the file could not play through is not a place to resume from. The short-file case measured
// clean because 8215 refuses to store a position for a file that short; a 40 second file is different - playing to 6s
// stores 6, and then jumping into the bytes that are missing raises the media error AT 24, and the app saved 24 as the
// position. Re-picking the same file then resumed at 0:24, handing the person straight back into the failure the app
// had just recorded, with the card calling that place "Last good position" when nothing was ever played there.
// The fix is that a failing element does not write a position: what it saves must be a place it played.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8653-'));
const full=path.join(dir,'full.mp4'), cut=path.join(dir,'cut40.mp4'), good=path.join(dir,'good40.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15:duration=40','-f','lavfi','-i','sine=frequency=440:duration=40','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',full]);
const buf=fs.readFileSync(full);
fs.writeFileSync(cut,buf.subarray(0,Math.floor(buf.length*0.62)));
fs.writeFileSync(good,buf);
const st=()=>p.evaluate(()=>{
  const v=document.getElementById('lpVideo');
  let pos={};try{pos=JSON.parse(localStorage.getItem('vp-lp-pos.v1')||'{}');}catch(e){}
  const mine=Object.keys(pos).filter(k=>k.indexOf('cut40.mp4|')===0).map(k=>pos[k])[0];
  return {t:Math.round((v.currentTime||0)*10)/10,dur:v&&isFinite(v.duration)?Math.round(v.duration*10)/10:null,
    err:v.error?v.error.code:null,hasplayed:v.dataset.hasplayed||null,saved:mine===undefined?null:mine,
    session:(document.getElementById('lpSessionMsg')||{}).textContent.trim()};
});
const pick=async f=>{await p.setInputFiles('#lpFile',[]);await p.waitForTimeout(150);await p.setInputFiles('#lpFile',[f]);};
// 1. Play a little, then jump into the bytes that are not there.
await p.setInputFiles('#lpFile',[cut]);
await p.waitForTimeout(1200);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForTimeout(6500);
const played=await st();
assert.ok(played.t>4,'the file played past the five second floor ('+played.t+')');
await p.evaluate(()=>{document.getElementById('lpVideo').currentTime=24;});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(900);
const stopped=await st();
assert.equal(stopped.err,3,'the jump into the missing bytes raised the media error ('+stopped.err+')');
assert.ok(stopped.saved===null||stopped.saved<10,'the failure point is not remembered as a place to resume ('+stopped.saved+')');
// 2. Re-picking the same file does not hand the person back into the failure.
await pick(cut);
await p.waitForTimeout(2500);
const again=await st();
assert.ok(again.t<10,'the re-picked file resumes at a place it played, not where it broke ('+again.t+')');
// 3. The control: a file paused normally still keeps its place.
await pick(good);
await p.waitForTimeout(1500);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.currentTime=12;v.play().catch(()=>{});});
await p.waitForTimeout(1200);
await p.evaluate(()=>{document.getElementById('lpVideo').pause();});
await p.waitForTimeout(600);
const kept=await p.evaluate(()=>{let pos={};try{pos=JSON.parse(localStorage.getItem('vp-lp-pos.v1')||'{}');}catch(e){}
  const k=Object.keys(pos).filter(x=>x.indexOf('good40.mp4|')===0);const v=k.length?pos[k[0]]:null;
  /* Round 9384: a place is stored with the time of the activity that produced it now, so read the number out of either shape. */
  return typeof v==='number'?v:(v&&typeof v.t==='number'?v.t:null);});
assert.ok(kept>10,'a file paused normally still keeps its place ('+kept+')');
console.log('round 8653 ok, console errors:',errors.length);
});
