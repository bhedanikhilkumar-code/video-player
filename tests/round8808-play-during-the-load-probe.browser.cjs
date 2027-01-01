// Round 8808: pressing play while the load-time probe is running must not lose the press.
// 8806 resolves the length of a headerless file with one seek past the end when the file loads. A person who
// picks a file and presses play straight away presses it inside that window: measured, play at 170ms started the
// element, the probe's seek to the end landed at 228ms, and the file sat paused at 5.92 for ever - the person
// pressed play on a 6s clip and got a finished one. Play now cancels the probe and puts the playhead back.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8808-play-during-the-load-probe.browser.cjs
const assert=require('node:assert/strict'),cp=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const run=require('./round445-harness.cjs');
let b64=null;
try{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp8808-')),out=path.join(dir,'nodur.webm');
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x240:rate=12','-t','6',
    '-c:v','libvpx','-b:v','200k','-f','webm','-live','1','-y',out],{stdio:'ignore'});
  b64=fs.readFileSync(out).toString('base64');
  fs.rmSync(dir,{recursive:true,force:true});
}catch(e){
  console.log('SKIP round 8808: ffmpeg is not available here, so a webm with no duration in its header cannot be built ('+e.message+')');
  process.exit(0);
}
run(async({p,boot,errors})=>{
  await boot();
  const r=await p.evaluate(async({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'nodur.webm',{type:'video/webm',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const v=document.querySelector('#lpVideo');
    const inp=document.querySelector('#lpFile');
    const marks=[];
    const t0=performance.now();
    const bar=document.querySelector('#lpSeekBar');
    const id=setInterval(()=>marks.push([Math.round(performance.now()-t0),v.dataset.lenProbe8806||'-',+v.currentTime.toFixed(2),v.paused?'P':'R',bar.getAttribute('aria-valuenow'),bar.getAttribute('aria-valuetext')]),20);
    inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
    // press play as soon as the element can play - inside the probe window, which is what a person does
    // deterministic: press play the moment the probe is running, rather than hoping the timing lands
    const why=await new Promise(res=>{
      const t=setInterval(()=>{ if(v.dataset.lenProbe8806==='running'){ clearInterval(t); v.play().then(()=>res('played')).catch(e=>res('rejected '+e.name)); } },5);
      setTimeout(()=>res('never running'),4000);
    });
    await new Promise(r=>setTimeout(r,1500));
    clearInterval(id);
    return {why,marks:marks.slice(0,60),final:{t:+v.currentTime.toFixed(2),paused:v.paused,ended:v.ended,dur:String(v.duration),mark:v.dataset.lenProbe8806||null}};
  },{b64});
  assert.equal(r.why,'played','the play press was honoured');
  const f=r.final;
  assert.ok(f.t>0.2,'the file is actually playing from where play was pressed, not sitting at the start ('+f.t+')');
  assert.ok(f.t<f.dur-0.3,'and it is not parked at the end of the file ('+f.t+' of '+f.dur+')');
  assert.equal(f.ended,false,'the clip did not run to its end behind the press');
  assert.equal(f.paused,false,'and it is still playing a second and a half later');
  assert.notEqual(f.mark,'running','the probe did not stay running after the press ('+f.mark+')');
  assert.ok(['cancelled','done','gaveup'].indexOf(f.mark)>=0,'the probe recorded a settled state ('+f.mark+')');
  // the mark never went backwards into a second probe, and nothing showed a non-number on the bar
  const bad=await p.evaluate(()=>{
    const bar=document.querySelector('#lpSeekBar'),msg=document.getElementById('lpSessionMsg');
    const vals=[bar.getAttribute('aria-valuenow'),bar.getAttribute('aria-valuetext'),msg.textContent];
    return vals.filter(x=>x&&/(NaN|Infinity|undefined)/.test(x));
  });
  assert.deepEqual(bad,[],'no surface shows a non-number after the press');
  // the 300ms before the probe must be the honest unknown state, not a fraction the app invented
  const early=r.marks.filter(m=>m[0]<280);
  assert.ok(early.length>3,'the window before the probe was sampled ('+early.length+' readings)');
  assert.deepEqual(early.filter(m=>m[4]!==null).map(m=>m[4]),[],'before the probe the bar asserts no fraction at all');
  const late=r.marks.filter(m=>m[1]==='done');
  assert.ok(late.some(m=>m[4]!==null),'and once the probe lands it reports a fraction ('+JSON.stringify(late.slice(0,2))+')');
  assert.deepEqual(errors,[]);
  console.log('PASS play pressed during the load-time probe is honoured: the file plays from where it was pressed, is not parked at the end, and the probe settles ('+f.mark+')');
});
