// Round 8813: the loop card asks the one function for the file's length.
// 8812 gave the bar, the seek choke point, the save and the restore one answer to "how long is this file" and left
// the loop card reading the element directly. On a 40s headerless file that autoplays the card then contradicted
// itself on one screen: the bar read "0:13 / 0:39" while Set B said "The length is not known yet - play a moment,
// then set B." Everything in that card now asks loopLen8813(), which is the same answer the bar uses.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8813-loop-card-uses-the-known-length.browser.cjs
const assert=require('node:assert/strict'),cp=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const run=require('./round445-harness.cjs');
let b64=null;
try{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp8813-')),out=path.join(dir,'nodur40.webm');
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x240:rate=12','-t','40',
    '-c:v','libvpx','-b:v','200k','-f','webm','-live','1','-y',out],{stdio:'ignore'});
  b64=fs.readFileSync(out).toString('base64');
  fs.rmSync(dir,{recursive:true,force:true});
}catch(e){
  console.log('SKIP round 8813: ffmpeg is not available here, so a webm with no duration in its header cannot be built ('+e.message+')');
  process.exit(0);
}
run(async({p,boot,pick,files,errors})=>{
  const st=()=>p.evaluate(()=>{
    const v=document.querySelector('#lpVideo'),bar=document.querySelector('#lpSeekBar');
    return {t:+v.currentTime.toFixed(2),dur:String(v.duration),known:v.dataset.lenKnown8812||null,
      loop:document.getElementById('lpLoopMsg').textContent.replace(/\s+/g,' ').trim(),
      bar:bar.getAttribute('aria-valuetext'),now:bar.getAttribute('aria-valuenow')};
  });
  await boot();
  await p.evaluate(async({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'nodur40.webm',{type:'video/webm',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2,null,{timeout:8000});
  await p.evaluate(()=>document.querySelector('#lpVideo').play());          // autoplay: the case 8808 does not probe
  await p.waitForFunction(()=>document.querySelector('#lpVideo').dataset.lenKnown8812,null,{timeout:8000});
  await p.waitForTimeout(500);

  let s=await st();
  const known=+s.known;
  assert.ok(known>35&&known<45,'the app knows the length while the element does not ('+s.known+')');
  assert.equal(s.dur,'Infinity','the element still reports Infinity ('+s.dur+')');
  assert.ok(s.now!==null,'and the bar shows a fraction: valuenow='+s.now);

  // 1. Set B before Set A still says the other sentence, which is about order rather than length
  const disabledB=await p.evaluate(()=>document.getElementById('lpSetB').disabled);
  await p.evaluate(()=>document.getElementById('lpSetB').click());
  await p.waitForTimeout(300);
  assert.equal(disabledB,true,'Set B is disabled until A is set, which is the order question');
  assert.match((await st()).loop,/^Set A, then set B/,'and the line still says what to do first');

  // 2. Set A then Set B - the length is known, so the loop must set
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=2;});
  await p.waitForTimeout(300);
  await p.evaluate(()=>document.getElementById('lpSetA').click());
  await p.waitForTimeout(300);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=13;});
  await p.waitForTimeout(300);
  await p.evaluate(()=>document.getElementById('lpSetB').click());
  await p.waitForTimeout(400);
  s=await st();
  assert.match(s.loop,/^A 0:0\d \/ B 0:13/,'the loop sets at the ends that were chosen: "'+s.loop+'"');
  assert.ok(!/length is not known/.test(s.loop),'and the card no longer claims it does not know the length: "'+s.loop+'"');
  assert.match(s.loop,/Loop active/,'the loop is active: "'+s.loop+'"');

  // 3. a typed time past the end clamps to the end, because the card is showing that end
  await p.evaluate(()=>{
    const b=document.getElementById('lpLoopB')||document.querySelector('#lpLoopBox input[data-role="b"]');
    const inputs=[...document.querySelectorAll('#lpLoopBox input')];
    const el=inputs[inputs.length-1];
    el.value='1:00'; el.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await p.waitForTimeout(500);
  s=await st();
  assert.ok(!/inside the file/.test(s.loop),'a time past the end is not refused: "'+s.loop+'"');
  assert.match(s.loop,/B 0:39|B 0:40/,'it is clamped to the file\'s end: "'+s.loop+'"');

  // 4. jumping to a time inside the file works on this file too (the loop is cleared first: an active loop pulls
  //    the playhead back to A, which would measure the loop rather than the jump)
  await p.evaluate(()=>{document.getElementById('lpLoopClear').click();document.querySelector('#lpVideo').pause();});
  await p.waitForTimeout(400);
  await p.evaluate(()=>{
    const j=document.getElementById('lpJump'); if(!j)return;
    j.value='0:20';
    document.getElementById('lpJumpForm').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
  });
  await p.waitForTimeout(500);
  s=await st();
  assert.ok(Math.abs(s.t-20)<1.5,'a typed jump lands where it was asked ('+s.t+')');

  // 5. control: a file whose element knows its length behaves as it did
  await pick([files[0]]); await p.waitForTimeout(800);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;});
  await p.waitForTimeout(300);
  await p.evaluate(()=>document.getElementById('lpSetA').click());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=12;});
  await p.waitForTimeout(300);
  await p.evaluate(()=>document.getElementById('lpSetB').click());
  await p.waitForTimeout(400);
  s=await st();
  assert.match(s.loop,/^A 0:05 \/ B 0:12/,'the same gestures on a 35s file still set the loop: "'+s.loop+'"');

  assert.deepEqual(errors,[]);
  console.log('PASS the loop card asks the one function for the length: Set B sets on a file the element cannot measure, a typed time past the end clamps, a typed jump lands, and a file the element knows behaves as before');
});
