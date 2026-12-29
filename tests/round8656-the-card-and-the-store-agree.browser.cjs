const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8656: the card and the saved position are two owners of one number, and after a stop and a re-pick they agree.
// 8653 stopped a failure point being written to localStorage and 8654 stopped the card naming one; this asks the pair
// together, on the shape where they could drift: a 40 second file that plays to 6, is jumped into the missing bytes,
// and is then picked again. Measured: nothing is ever stored for it (8215 refuses 5, and the next five second tick
// never comes before the error), the card names 0:06 while it is stopped - true, it played there - and the fresh load
// after the re-pick says "This source has not played yet", which is true of that load. No surface claims a position the
// file does not have, so this pins it.
// The reason nothing is stored is worth having here, because it is what a person would report as a bug: 8215 only
// keeps a position that is past five seconds AND more than ten from the end, so a file of about fifteen seconds or
// less never keeps a place at all - "resume where you left off" quietly does not exist below that length, by design.
// Falsified with: the card keeping the previous source's position across the re-pick (the natural regression of the
// per-source memory) - step 3 goes red, naming a place the new load has not reached.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8656-'));
const full=path.join(dir,'full.mp4'), cut=path.join(dir,'cut40.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15:duration=40','-f','lavfi','-i','sine=frequency=440:duration=40','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',full]);
const buf=fs.readFileSync(full);
fs.writeFileSync(cut,buf.subarray(0,Math.floor(buf.length*0.62)));
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const v=document.getElementById('lpVideo');
  let pos={};try{pos=JSON.parse(localStorage.getItem('vp-lp-pos.v1')||'{}');}catch(e){}
  const k=Object.keys(pos).filter(x=>x.indexOf('cut40.mp4|')===0);
  return {cardPos:t('recoveryPosition346'),cardMsg:t('recoveryMsg346'),
    t:Math.round((v.currentTime||0)*10)/10,err:v.error?v.error.code:null,store:k.length?pos[k[0]]:null};
});
// 1. Play a few seconds, then jump into the bytes that are not there.
await p.setInputFiles('#lpFile',[cut]);
await p.waitForTimeout(1200);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForTimeout(6500);
const played=await st();
assert.match(played.cardPos,/Last good position: 0:0[5-9]/,'while it plays the card names where it is ('+played.cardPos+')');
assert.equal(played.store,null,'and nothing is stored yet - 8215 refuses a five second position ('+played.store+')');
await p.evaluate(()=>{document.getElementById('lpVideo').currentTime=24;});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(800);
const stopped=await st();
assert.equal(stopped.err,3,'the jump raised the media error ('+stopped.err+')');
assert.match(stopped.cardPos,/Last good position: 0:0[5-9]/,'the card still names the place it played ('+stopped.cardPos+')');
assert.equal(stopped.store,null,'and the break was not written to the saved position ('+stopped.store+')');
// 2. Picking the same file again: a fresh load, and neither owner claims a position it has not reached.
await p.setInputFiles('#lpFile',[]);
await p.waitForTimeout(150);
await p.setInputFiles('#lpFile',[cut]);
await p.waitForTimeout(2500);
const again=await st();
assert.equal(again.err,null,'the fresh load has no error ('+again.err+')');
assert.ok(again.t<2,'it starts at the beginning ('+again.t+')');
assert.match(again.cardPos,/has not played yet/,'and the card says so rather than naming the previous load\'s position ('+again.cardPos+')');
assert.equal(again.store,null,'with nothing stored to resume from ('+again.store+')');
console.log('round 8656 ok, console errors:',errors.length);
});
