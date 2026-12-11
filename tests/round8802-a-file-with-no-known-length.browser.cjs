// Round 8802: a file whose length the element does not know. A MediaRecorder webm carries no duration in its
// header, so Chrome loads it at readyState 4 with video.duration === Infinity. On that file the loop's Set A
// button did nothing at all - the handler refused silently - the seek bar reported a fraction of a length that
// did not exist (0 for ever, so it looked stuck at the start while the file played), and Set B armed an end
// against a length nobody had. A now records the playhead, which is known; B refuses and says why; the bar
// carries the elapsed time and stops asserting a fraction.
// The clip is built here with ffmpeg (-f webm -live 1 writes no duration), the way 8216 taught, and the test
// says in words that it skipped if ffmpeg is missing rather than passing quietly.
// Run: node tests/round8802-a-file-with-no-known-length.browser.cjs
const assert=require('node:assert/strict'),cp=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const run=require('./round445-harness.cjs');
let b64=null;
try{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp8802-')), out=path.join(dir,'nodur.webm');
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x240:rate=12','-t','6',
    '-c:v','libvpx','-b:v','200k','-f','webm','-live','1','-y',out],{stdio:'ignore'});
  b64=fs.readFileSync(out).toString('base64');
  fs.rmSync(dir,{recursive:true,force:true});
}catch(e){
  console.log('SKIP round 8802: ffmpeg is not available here, so a webm with no duration in its header cannot be built ('+e.message+')');
  process.exit(0);
}
run(async({p,boot,errors})=>{
  await boot();
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'nodur.webm',{type:'video/webm',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    // Round 8806 moved the resolve to the moment a file loads, so a headerless file no longer stays unknown by
    // itself. The state this test pins is still a real one, and it is the case the guards exist for: a file whose
    // length genuinely never resolves - a live stream or a MediaSource feed with no seekable end, or a source
    // still being written where the element never works the length out - so the test holds that state the way the
    // app itself records it: the probe mark on the element, set before the file loads.
    // The app clears this mark when a new resource starts (round 8807), so it is set from a loadstart listener
    // registered after the app's own - which runs after the clear and before the load probe.
    document.querySelector('#lpVideo').addEventListener('loadstart', function () { this.dataset.lenProbe8806 = 'done'; });
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2,null,{timeout:10000});
  await p.waitForTimeout(800);

  const st=()=>p.evaluate(()=>{
    const v=document.querySelector('#lpVideo'), bar=document.querySelector('#lpSeekBar'), fill=document.querySelector('#lpSeekFill');
    return {dur:String(v.duration), t:+v.currentTime.toFixed(2),
      line:(document.getElementById('lpLoopMsg')||{}).textContent.replace(/\s+/g,' ').trim(),
      boxes:[...document.querySelectorAll('#lpLoopTypeRow input')].map(i=>i.value),
      setBDisabled:document.getElementById('lpSetB').disabled,
      now:bar.getAttribute('aria-valuenow'), text:bar.getAttribute('aria-valuetext'),
      fill:fill?fill.style.width:null};
  });
  const seek=async(t)=>{await p.evaluate((x)=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=x;},t);await p.waitForTimeout(600);};

  let s=await st();
  if(s.dur!=='Infinity'){
    console.log('SKIP round 8802: this browser computed a length ('+s.dur+') for the headerless webm, so the unknown-length state cannot be driven here');
    return;
  }

  // Set A records the playhead, which is known.
  await p.evaluate(()=>document.getElementById('lpSetA').click());
  await p.waitForTimeout(400);
  s=await st();
  assert.match(s.line,/^A 0:00/,'Set A records the playhead on a file with no known length: "'+s.line+'"');
  assert.deepEqual(s.boxes,['0:00',''],'and the box shows it: '+JSON.stringify(s.boxes));
  assert.equal(s.setBDisabled,false,'Set B becomes available once A is set');

  // Set B refuses while the length is unknown, and says why.
  await p.evaluate(()=>document.getElementById('lpSetB').click());
  await p.waitForTimeout(400);
  s=await st();
  assert.equal(s.dur,'Infinity','the length is still unknown here: '+s.dur);
  assert.equal(s.line,'The length is not known yet - play a moment, then set B.','Set B says why it cannot be set: "'+s.line+'"');
  assert.deepEqual(s.boxes,['0:00',''],'and does not half-arm the loop: '+JSON.stringify(s.boxes));

  // The bar has no fraction to report while the length is unknown: elapsed time, no valuenow, no fill.
  await seek(2);
  s=await st();
  assert.equal(s.dur,'Infinity','still no length after a small seek: '+s.dur);
  assert.equal(s.now,null,'with no known length the bar does not claim a position fraction: valuenow='+s.now);
  assert.equal(s.text,'0:02','it carries the elapsed time instead: "'+s.text+'"');
  assert.equal(s.fill,'0%','and draws no fill, because a fill is a proportion of a length there is not');

  // A seek that loads the end makes Chrome work the length out; then B can be set and the bar reports a fraction again.
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');try{v.currentTime=1e6;}catch(e){window.__seekErr=String(e);}});
  await p.waitForTimeout(900);
  s=await st();
  assert.ok(s.dur!=='Infinity','after seeking past the end the length is known: '+s.dur);
  assert.ok(s.now!==null,'and the bar reports a fraction again: valuenow='+s.now);
  await seek(4);
  await p.evaluate(()=>document.getElementById('lpSetB').click());
  await p.waitForTimeout(400);
  s=await st();
  assert.match(s.line,/Loop active/,'with a known length the loop sets: "'+s.line+'"');

  assert.deepEqual(errors,[]);
  console.log('PASS a file with no known length says so: A records the playhead, B explains, the bar stops claiming a fraction');
});
