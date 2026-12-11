// Round 8805: the jump chips on a file whose length the element does not know yet.
// Thirteen of them - middle, near end, quarters, the percent jumps, play from the middle, play the last seconds,
// pause at the middle, pause near the end - refused silently on such a file: the playhead did not move, nothing
// was said, and the card looked broken. The length is knowable by seeking far past the end once, so the press is
// now taken, the length resolved, and the same chip pressed again, which lands where the chip says.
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
run(async({p,boot,errors})=>{
  await boot();
  await p.evaluate(async({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'nodur.webm',{type:'video/webm',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2,null,{timeout:10000});
  await p.waitForTimeout(800);
  const st=()=>p.evaluate(()=>{
    const v=document.querySelector('#lpVideo'),bar=document.querySelector('#lpSeekBar');
    return {dur:String(v.duration),t:+v.currentTime.toFixed(3),now:bar.getAttribute('aria-valuenow'),
      text:bar.getAttribute('aria-valuetext'),line:document.getElementById('lpSessionMsg').textContent.replace(/\s+/g,' ').trim()};
  });
  let s=await st();
  if(s.dur!=='Infinity'){
    console.log('SKIP round 8805: this browser computed a length ('+s.dur+') for the headerless webm, so the unknown-length state cannot be driven here');
    return;
  }

  // Nothing may show a non-number while the length is being worked out: a visible NaN is worse than a dead chip.
  await p.evaluate(()=>{
    window.__seen8805=[];
    const bar=document.getElementById('lpSeekBar'),msg=document.getElementById('lpSessionMsg');
    const tick=()=>{window.__seen8805.push([bar.getAttribute('aria-valuenow'),bar.getAttribute('aria-valuetext'),msg.textContent]);};
    tick();
    window.__watch8805=setInterval(tick,25);
  });

  const press=async(id,ms=700)=>{await p.evaluate(i=>document.getElementById(i).click(),id);await p.waitForTimeout(ms);return st();};

  // Jump to the middle: half of the length the element worked out, and the bar right afterwards.
  s=await press('lpMidBtn');
  const dur=+s.dur;
  assert.ok(isFinite(dur)&&dur>0,'the length is known after the press: '+s.dur);
  assert.ok(Math.abs(s.t-dur/2)<0.06,'Jump to the middle lands at half the file ('+s.t+' of '+dur+')');
  assert.ok(Math.abs(s.t-dur)>0.5,'and the playhead is not left where the probe put it ('+s.t+' of '+dur+')');
  assert.ok(Math.abs(+s.now-50)<=2,'the bar reports a fraction again: valuenow='+s.now);
  assert.match(s.text,/^\d+:\d\d \/ \d+:\d\d$/,'and its value text is two times: "'+s.text+'"');

  // A percent jump, then near the end.
  s=await press('lpJump20Btn',500);
  assert.ok(Math.abs(s.t-dur*0.2)<0.06,'Jump to 20 percent lands at a fifth of the file ('+s.t+' of '+dur+')');
  assert.ok(Math.abs(+s.now-20)<=2,'the bar agrees: valuenow='+s.now);
  s=await press('lpEndBtn',500);
  assert.ok(Math.abs(s.t-(dur-1))<0.06,'Jump near the end lands one second before the end ('+s.t+' of '+dur+')');
  s=await press('lpQuarterBtn',500);
  assert.ok(Math.abs(s.t-dur/4)<0.06,'Jump to a quarter lands at a quarter ('+s.t+' of '+dur+')');

  // Nothing said anything about a length it did not know, and nothing showed a non-number.
  const seen=await p.evaluate(()=>{clearInterval(window.__watch8805);return window.__seen8805;});
  assert.ok(seen.length>20,'the window was sampled ('+seen.length+' readings)');
  const bad=seen.filter(r=>r.some(x=>x&&/(NaN|Infinity|undefined)/.test(x)));
  assert.deepEqual(bad.slice(0,3),[],'no reading during the resolve window showed a non-number');
  const said=seen.filter(r=>/length is not known yet/.test(r[2]));
  assert.deepEqual(said.slice(0,2),[],'and the fallback sentence never appeared, because the length resolved');

  assert.deepEqual(errors,[]);
  console.log('PASS the jump chips honour the press on a file with no known length: the length is resolved, the jump lands where the chip says, the bar reports a fraction, and no reading shows a non-number');
});
