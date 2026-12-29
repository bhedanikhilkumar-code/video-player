// Round 8815: a file longer than an hour - the copy chips say the same clock as the bar and each other.
// Measured before this on a 1:01:40 clip at 30:50: "Copy video length" copied "1:01:40" and the bar's value text
// read "30:50 / 1:01:40", but "Copy total length with time" copied "30:50 / 61:40" - an hour folded into minutes,
// from its own copy of the clock. Round 94's chip had the hour and round 123's did not.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8815-the-copy-chips-keep-the-hour.browser.cjs
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
const run=require('./round445-harness.cjs');
run(async({p,boot,pick,files,errors})=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp8815-'));
  const longPath=path.join(dir,'Long.mp4');
  // 3700s = 1:01:40. One frame every five seconds keeps the file tiny and the encode instant; only the clock matters.
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','color=c=black:s=64x36:rate=0.2',
    '-t','3700','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',longPath]);
  const long={name:'Long.mp4',mimeType:'video/mp4',buffer:fs.readFileSync(longPath)};

  const clip=()=>p.evaluate(async()=>{
    window.__cp=[];
    Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__cp.push(String(t));return Promise.resolve();}},configurable:true});
    return true;
  });
  const press=async(id)=>{await p.evaluate(i=>{window.__cp.length=0;document.getElementById(i).click();},id);
    await p.waitForTimeout(200);
    return p.evaluate(()=>({cp:window.__cp.slice(),
      toast:((document.getElementById('vpToast')||{}).textContent||'').replace(/\s+/g,' ').trim()}));};

  await boot(); await clip();

  // 1. the hour-long file: every clock on the screen agrees
  await pick([long]); await p.waitForTimeout(1200);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=1850;});
  await p.waitForTimeout(400);
  const bar=await p.evaluate(()=>document.getElementById('lpSeekBar').getAttribute('aria-valuetext'));
  assert.equal(bar,'30:50 / 1:01:40','the bar reads the length with its hour ('+bar+')');

  const end=await press('lpCopyEndBtn');
  assert.deepEqual(end.cp,['30:50 / 1:01:40'],'Copy total length with time copies the same clock as the bar ('+JSON.stringify(end.cp)+')');
  assert.equal(end.toast,'Copied: 30:50 / 1:01:40','and the note it shows says the same ('+end.toast+')');

  const len=await press('lpCopyLenBtn');
  assert.deepEqual(len.cp,['1:01:40'],'Copy video length still copies 1:01:40 ('+JSON.stringify(len.cp)+')');

  const pos=await press('lpCopyPosBtn');
  assert.deepEqual(pos.cp,['30:50 / 1:01:40'],'and the position chip agrees with both ('+JSON.stringify(pos.cp)+')');

  // 2. under an hour nothing changed, so this cannot pass by adding an hour everywhere
  await pick([files[0]]); await p.waitForTimeout(900);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=12.5;});
  await p.waitForTimeout(300);
  const short=await press('lpCopyEndBtn');
  assert.deepEqual(short.cp,['0:12 / 0:35'],'a 35-second file still copies 0:12 / 0:35 ('+JSON.stringify(short.cp)+')');
  const shortLen=await press('lpCopyLenBtn');
  assert.deepEqual(shortLen.cp,['0:35'],'and its length still copies 0:35 ('+JSON.stringify(shortLen.cp)+')');

  // 3. the first minute of the long file, where the hour is not in the answer yet
  await pick([long]); await p.waitForTimeout(1000);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=30;});
  await p.waitForTimeout(300);
  const early=await press('lpCopyEndBtn');
  assert.deepEqual(early.cp,['0:30 / 1:01:40'],'inside the first minute the playhead has no hour and the length keeps its own ('+JSON.stringify(early.cp)+')');

  fs.rmSync(dir,{recursive:true,force:true});
  assert.deepEqual(errors,[]);
  console.log('PASS the copy chips keep the hour: a 1:01:40 file copies 30:50 / 1:01:40 from the total-length chip, the same as the bar and the other chips, and a 35-second file is unchanged');
});
