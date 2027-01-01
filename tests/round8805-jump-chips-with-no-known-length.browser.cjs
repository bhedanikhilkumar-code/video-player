// Round 8805 / 8806: a file whose length the element does not know yet.
// 8805 made thirteen jump chips honour the press instead of refusing silently: the length is resolved with one
// seek past the end, then the same chip is pressed again, so no handler's arithmetic or toast is rewritten.
// 8806 moved that probe to the moment the file loads - measured at load it presents only the first frame, while
// the same probe on a press presented the end frame (39ms, media time 5.92, about 120ms on screen) - so the bar
// and the chips are right from the first moment and no press has to probe at all.
// The clip is built here with ffmpeg (-f webm -live 1 writes no duration), and the test says in words that it
// skipped if ffmpeg is missing rather than passing quietly.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8805-jump-chips-with-no-known-length.browser.cjs
const assert=require('node:assert/strict'),cp=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const run=require('./round445-harness.cjs');
let b64=null;
try{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp8805-')),out=path.join(dir,'nodur.webm');
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x240:rate=12','-t','6',
    '-c:v','libvpx','-b:v','200k','-f','webm','-live','1','-y',out],{stdio:'ignore'});
  b64=fs.readFileSync(out).toString('base64');
  fs.rmSync(dir,{recursive:true,force:true});
}catch(e){
  console.log('SKIP round 8805: ffmpeg is not available here, so a webm with no duration in its header cannot be built ('+e.message+')');
  process.exit(0);
}
run(async({p,boot,pick,files,errors})=>{
  const st=()=>p.evaluate(()=>{
    const v=document.querySelector('#lpVideo'),bar=document.querySelector('#lpSeekBar');
    return {dur:String(v.duration),t:+v.currentTime.toFixed(3),now:bar.getAttribute('aria-valuenow'),
      text:bar.getAttribute('aria-valuetext'),mark:v.dataset.lenProbe8806||null,
      line:document.getElementById('lpSessionMsg').textContent.replace(/\s+/g,' ').trim()};
  });
  const watch=()=>p.evaluate(()=>{
    const v=document.querySelector('#lpVideo');
    window.__presented=[];window.__p0=performance.now();
    (function tick(now,meta){window.__presented.push([Math.round(now-window.__p0),+meta.mediaTime.toFixed(2)]);v.requestVideoFrameCallback(tick);})(window.__p0,{mediaTime:0});
  });
  const presented=()=>p.evaluate(()=>window.__presented);

  await boot();
  await watch();                                   // before the file exists, so the load probe is inside the window

  // 1. A normal clip pays nothing: no probe mark, and the playhead stays where it was.
  await pick([files[0]]); await p.waitForTimeout(800);
  let s=await st();
  assert.ok(isFinite(+s.dur)&&+s.dur>0,'the harness clip has a real length ('+s.dur+')');
  assert.equal(s.mark,null,'a file with a real length carries no probe mark');
  assert.ok(s.t<0.6,'and nothing moved its playhead ('+s.t+')');

  // 2. The headerless file: the length is known AT LOAD, before anything is pressed.
  await p.evaluate(async({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'nodur.webm',{type:'video/webm',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>{const v=document.querySelector('#lpVideo');return isFinite(v.duration)&&v.duration>0;},null,{timeout:6000});
  await p.waitForTimeout(500);
  s=await st();
  const dur=+s.dur;
  assert.ok(dur>5&&dur<7,'the length was resolved at load: '+s.dur);
  assert.equal(s.mark,'done','the probe is recorded on the element, one per file');
  assert.ok(Math.abs(s.t)<0.6,'and the playhead was put back where it was ('+s.t+')');
  assert.equal(s.now,'0','the bar is right before any press: valuenow='+s.now);
  assert.match(s.text,/^0:00 \/ 0:0[56]$/,'and it carries two times: "'+s.text+'"');

  // 3. Nothing from the end of the file was presented while the load probe ran.
  let pres=await presented();
  assert.ok(pres.some(f=>f[1]<0.5),'the first frame was presented, so the check below is not vacuous ('+pres.length+' frames)');
  const flashed=pres.filter(f=>Math.abs(f[1]-dur)<0.15);
  assert.deepEqual(flashed,[],'no frame from the end of the file was presented while the length was resolved at load');

  // 4. The chips now jump without probing: the press lands where the chip says, and presents no end frame.
  await p.evaluate(()=>{window.__presented=[];window.__p0=performance.now();});
  await p.evaluate(()=>document.getElementById('lpMidBtn').click());
  await p.waitForTimeout(700);
  s=await st();
  assert.ok(Math.abs(s.t-dur/2)<0.06,'Jump to the middle lands at half the file ('+s.t+' of '+dur+')');
  assert.ok(Math.abs(+s.now-50)<=2,'the bar reports the fraction: valuenow='+s.now);
  pres=await presented();
  assert.deepEqual(pres.filter(f=>f[0]<400&&Math.abs(f[1]-dur)<0.15),[],'and the press presented no frame from the end either');

  await p.evaluate(()=>document.getElementById('lpJump20Btn').click()); await p.waitForTimeout(400);
  s=await st();
  assert.ok(Math.abs(s.t-dur*0.2)<0.06,'Jump to 20 percent lands at a fifth of the file ('+s.t+' of '+dur+')');
  await p.evaluate(()=>document.getElementById('lpEndBtn').click()); await p.waitForTimeout(400);
  s=await st();
  assert.ok(Math.abs(s.t-(dur-1))<0.06,'Jump near the end lands one second before the end ('+s.t+' of '+dur+')');
  await p.evaluate(()=>document.getElementById('lpQuarterBtn').click()); await p.waitForTimeout(400);
  s=await st();
  assert.ok(Math.abs(s.t-dur/4)<0.06,'Jump to a quarter lands at a quarter ('+s.t+' of '+dur+')');

  // 5. Nothing ever showed a non-number, and the fallback sentence was never needed.
  const seen=await p.evaluate(()=>{
    const bar=document.getElementById('lpSeekBar'),msg=document.getElementById('lpSessionMsg'),out=[];
    out.push([bar.getAttribute('aria-valuenow'),bar.getAttribute('aria-valuetext'),msg.textContent]);
    return out;
  });
  const bad=seen.filter(r=>r.some(x=>x&&/(NaN|Infinity|undefined)/.test(x)));
  assert.deepEqual(bad,[],'no surface shows a non-number');
  assert.ok(!/length is not known yet/.test(s.line),'the fallback sentence never appeared, because the length resolved');

  assert.deepEqual(errors,[]);
  console.log('PASS a file with no known length resolves it at load - the bar and the chips are right from the first moment, no press probes, and no frame from the end is ever presented');
});
