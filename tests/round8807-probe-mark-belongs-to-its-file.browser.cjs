// Round 8807: the load-time probe mark belongs to the file it was recorded for.
// 8806 resolved the length of a headerless file once, at load, and recorded that on the element. The mark was
// never cleared, so the second headerless file loaded in the same session was never probed: measured, file A
// resolved to 5.917 and marked "done", then file B loaded with duration Infinity and stayed there while the mark
// still said done - and going back to A left it unknown too. A new resource starts with no mark.
// Two different clips are built here with ffmpeg (-f webm -live 1 writes no duration); the test says in words
// that it skipped if ffmpeg is missing rather than passing quietly.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8807-probe-mark-belongs-to-its-file.browser.cjs
const assert=require('node:assert/strict'),cp=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const run=require('./round445-harness.cjs');
function clip(name,secs){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp8807-')),out=path.join(dir,name);
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x240:rate=12','-t',String(secs),
    '-c:v','libvpx','-b:v','200k','-f','webm','-live','1','-y',out],{stdio:'ignore'});
  const b=fs.readFileSync(out).toString('base64');
  fs.rmSync(dir,{recursive:true,force:true});
  return b;
}
let a=null,b=null;
try{ a=clip('a.webm',6); b=clip('b.webm',9); }
catch(e){
  console.log('SKIP round 8807: ffmpeg is not available here, so webm files with no duration in their header cannot be built ('+e.message+')');
  process.exit(0);
}
run(async({p,boot,errors})=>{
  await boot();
  const st=()=>p.evaluate(()=>{const v=document.querySelector('#lpVideo'),bar=document.querySelector('#lpSeekBar');
    return {dur:String(v.duration),mark:v.dataset.lenProbe8806||null,now:bar.getAttribute('aria-valuenow'),
      text:bar.getAttribute('aria-valuetext'),name:(v.dataset.fileName276||'')};});
  const load=async(b64,name)=>{
    await p.evaluate(async({b64,name})=>{
      const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
      const f=new File([bin],name,{type:'video/webm',lastModified:1700000000000});
      const dt=new DataTransfer(); dt.items.add(f);
      const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
    },{b64,name});
    await p.waitForTimeout(1200);
    return st();
  };
  // 1. the first headerless file resolves at load, as 8806 landed
  let s=await load(a,'a.webm');
  assert.ok(isFinite(+s.dur)&&+s.dur>0,'the first headerless file resolves at load ('+s.dur+')');
  assert.equal(s.mark,'done','and it is marked done');
  const durA=+s.dur;

  // 2. a SECOND headerless file must resolve too - this is the defect: the mark from the first one blocked it
  s=await load(b,'b.webm');
  assert.ok(isFinite(+s.dur)&&+s.dur>0,'the second headerless file resolves at load too ('+s.dur+')');
  assert.ok(+s.dur>durA+1,'and it is the second file\'s own length ('+s.dur+' against '+durA+' for the first)');
  assert.equal(s.mark,'done','the mark belongs to this file as well');
  assert.equal(s.now,'0','the bar is right for it before any press: valuenow='+s.now);
  assert.match(s.text,/^0:00 \/ 0:0[89]$/,'and carries two times: "'+s.text+'"');

  // 3. and going back to the first file resolves again rather than inheriting the second file's mark
  s=await load(a,'a.webm');
  assert.ok(Math.abs(+s.dur-durA)<0.05,'going back to the first file resolves to its own length ('+s.dur+')');

  assert.deepEqual(errors,[]);
  console.log('PASS the load-time probe mark belongs to its file: two headerless files in a row each resolve their own length, and the bar is right for each before any press');
});
