// Round 8819: the local chapter list reads on the player's own clock. Measured before this on a 1:01:40 file with a
// chapter at the end: the row read "61:40 - Chapter 2" under a seek bar reading "1:01:40 / 1:01:40", and the row's
// aria names said "Loop this chapter 61:40", "Rename chapter 61:40", "Delete chapter 61:40". chFmt counted minutes
// past the hour; it asks window.__vpClock8816 now, the clock 8816 gave the rest of the player.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8819-the-chapter-list-keeps-the-hour.browser.cjs
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
const run=require('./round445-harness.cjs');
run(async({p,boot,pick,files,errors})=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp8819-')),lp=path.join(dir,'Long.mp4');
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','color=c=black:s=64x36:rate=0.2',
    '-t','3700','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',lp]);
  const addChapter=async(t)=>{
    await p.evaluate(x=>{document.querySelector('#lpVideo').currentTime=x;},t);
    await p.waitForTimeout(250);
    await p.evaluate(()=>{const b=document.getElementById('lpChAdd');if(b)b.click();});
    await p.waitForTimeout(400);
  };
  const rows=()=>p.evaluate(()=>[...document.querySelectorAll('#lpChList .ch-go')].map(b=>({text:b.textContent.trim(),t:b.dataset.t411})));
  const aria=()=>p.evaluate(()=>[...document.querySelectorAll('#lpChList .ch-mini')].map(b=>b.getAttribute('aria-label')));

  await boot();

  // 1. a file longer than an hour: the row and its aria names keep the hour, like the bar
  await pick([{name:'Long.mp4',mimeType:'video/mp4',buffer:fs.readFileSync(lp)}]); await p.waitForTimeout(1200);
  const bar=await p.evaluate(()=>document.getElementById('lpSeekBar').getAttribute('aria-valuetext'));
  assert.equal(bar,'0:00 / 1:01:40','the bar reads the length with its hour ('+bar+')');
  await addChapter(30);
  await addChapter(3700);
  let r=await rows();
  assert.deepEqual(r.map(x=>x.text),['0:30 · Chapter 1','1:01:40 · Chapter 2'],'the chapter rows read 0:30 and 1:01:40 ('+JSON.stringify(r.map(x=>x.text))+')');
  const names=await aria();
  assert.ok(names.some(n=>/1:01:40/.test(n)),'and a row aria name carries the hour too ('+JSON.stringify(names)+')');
  assert.ok(!names.some(n=>/61:40/.test(n)),'with none of them counting the hour in minutes ('+JSON.stringify(names)+')');

  // 2. under an hour the list is exactly as it was
  await pick([files[0]]); await p.waitForTimeout(900);
  await addChapter(30);
  await addChapter(20);
  r=await rows();
  assert.deepEqual(r.map(x=>x.text),['0:20 · Chapter 1','0:30 · Chapter 2'],'a 35-second file still reads 0:20 and 0:30 ('+JSON.stringify(r.map(x=>x.text))+')');

  fs.rmSync(dir,{recursive:true,force:true});
  assert.deepEqual(errors,[]);
  console.log('PASS the chapter list keeps the hour: on a 1:01:40 file the rows and their aria names read 1:01:40 like the bar does, and a 35-second file is unchanged');
});
