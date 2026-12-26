// Round 8812: a headerless file that AUTOPLAYS gets a length, offscreen, and keeps its place.
// 8808 deliberately never seeks a file that has been played, so such a file kept duration Infinity for the whole
// session and its bar never reported a fraction. Measured before this: duration Infinity, probe mark null, played
// mark 1, two seconds after coming back to it. The length is now learned from a detached element and recorded on the
// element; one function answers "how long is this file" and the bar, the choke point and the restore ask it.
// The clip is 40 seconds on purpose: the remembered-position store only keeps a position when t > 5 and
// t < dur - 10, so a 6-second clip can never hold one and could not settle the position half at all.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8812-length-learned-offscreen.browser.cjs
const assert=require('node:assert/strict'),cp=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const run=require('./round445-harness.cjs');
let b64=null;
try{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp8812-')),out=path.join(dir,'nodur40.webm');
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x240:rate=12','-t','40',
    '-c:v','libvpx','-b:v','200k','-f','webm','-live','1','-y',out],{stdio:'ignore'});
  b64=fs.readFileSync(out).toString('base64');
  fs.rmSync(dir,{recursive:true,force:true});
}catch(e){
  console.log('SKIP round 8812: ffmpeg is not available here, so a webm with no duration in its header cannot be built ('+e.message+')');
  process.exit(0);
}
run(async({p,boot,bytes,errors})=>{
  await boot();
  const st=()=>p.evaluate(()=>{
    const v=document.querySelector('#lpVideo'),bar=document.querySelector('#lpSeekBar');
    return {t:+v.currentTime.toFixed(2),dur:String(v.duration),paused:v.paused,name:v.dataset.fileName276||null,
      known:v.dataset.lenKnown8812||null,detached:v.dataset.lenDetached8812||null,
      now:bar.getAttribute('aria-valuenow'),text:bar.getAttribute('aria-valuetext')};
  });
  // record every presented frame, so "the offscreen learn presents nothing from the end" is measured not assumed
  await p.evaluate(()=>{
    const v=document.querySelector('#lpVideo');
    window.__presented=[];window.__p0=performance.now();
    (function tick(now,meta){window.__presented.push([Math.round(now-window.__p0),+meta.mediaTime.toFixed(2)]);v.requestVideoFrameCallback(tick);})(window.__p0,{mediaTime:0});
  });
  await p.evaluate(async({b64,bytes})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const webm=new File([bin],'nodur40.webm',{type:'video/webm',lastModified:1700000000000});
    const mp4=new File([Uint8Array.from(bytes)],'plain.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(webm); dt.items.add(mp4);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64,bytes:Array.from(bytes)});
  // autoplay it: this is the case 8808 refuses to probe
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2,null,{timeout:8000});
  await p.evaluate(()=>{document.querySelector('#lpVideo').play();});
  await p.waitForFunction(()=>{const v=document.querySelector('#lpVideo');return v.dataset.lenKnown8812||(isFinite(v.duration)&&v.duration>0);},null,{timeout:8000});
  await p.waitForTimeout(600);

  // 1. the length is learned, and the bar is right while the element still reports Infinity
  let s=await st();
  const known=+s.known;
  assert.ok(known>35&&known<45,'the length was learned for the headerless file ('+s.known+')');
  assert.equal(s.dur,'Infinity','the element itself still does not know it ('+s.dur+')');
  assert.ok(s.now!==null,'and the bar reports a fraction from the first moment: valuenow='+s.now);
  assert.match(s.text,/\/ 0:3[89]|\/ 0:4\d$/,'with two times in its value text: "'+s.text+'"');
  let pres=await p.evaluate(()=>window.__presented);
  assert.ok(pres.some(f=>f[1]<1),'frames were presented, so the check below is not vacuous ('+pres.length+')');
  assert.deepEqual(pres.filter(f=>Math.abs(f[1]-known)<0.2),[],'the offscreen learn presented no frame from the end of the file');

  // 2. its place is kept: play past eight seconds, go to the other file and come back
  await p.waitForFunction(()=>document.querySelector('#lpVideo').currentTime>8,null,{timeout:15000});
  await p.evaluate(()=>document.getElementById('lpNext').click()); await p.waitForTimeout(1200);
  s=await st();
  assert.equal(s.name,'plain.mp4','the queue moved to the second file');
  await p.evaluate(()=>document.getElementById('lpPrev').click()); await p.waitForTimeout(1800);
  s=await st();
  assert.equal(s.name,'nodur40.webm','and came back to the headerless one');
  assert.ok(s.t>7,'which resumed at its remembered position, not from the start ('+s.t+')');
  assert.ok(s.known&&Math.abs(+s.known-known)<0.5,'and its learned length is still on the element ('+s.known+')');

  // 3. the element wins over anything recorded
  await p.evaluate(()=>document.getElementById('lpNext').click()); await p.waitForTimeout(1200);
  const rule=await p.evaluate(()=>{
    const v=document.querySelector('#lpVideo'),bar=document.querySelector('#lpSeekBar');
    v.dataset.lenKnown8812='999';
    v.dispatchEvent(new Event('timeupdate'));
    return {dur:+v.duration.toFixed(2),text:bar.getAttribute('aria-valuetext'),now:bar.getAttribute('aria-valuenow')};
  });
  assert.ok(rule.dur>30,'the second file is the 35s clip ('+rule.dur+')');
  assert.ok(/\/ 0:3[45]$/.test(rule.text),'the bar uses the element\'s own length, not the recorded 999: "'+rule.text+'"');
  assert.ok(+rule.now<25,'and its fraction follows that length: valuenow='+rule.now);

  assert.deepEqual(errors,[]);
  console.log('PASS a headerless file that autoplays gets a length learned offscreen - no frame from the end, the bar right from the first moment - keeps its place through the queue, and the element still wins when it knows its own length');
});
