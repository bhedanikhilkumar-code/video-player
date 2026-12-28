// Round 8816: a loop at the hour mark of a long file - the card line, the two typed boxes and the edge handles say
// the same time. Measured before this on a 1:01:40 clip with A at 1:00:00 and B at 1:01:20: the card line read
// "A 1:00:00  / B 1:01:20 · 80s · Loop active" above boxes reading "60:00" and "61:20", and the two handles'
// value text - what a screen reader says for the slider - read "60:00" and "61:20". The card line used lfmt; the
// boxes and the handles each formatted their own m:ss.
// Round 8817 corrected one expectation below: this test first pinned the typed box on whole seconds ("0:12" beside a
// 0:12.5 handle), which was the same floor 8817 fixed. The box now reads 0:12.5, the value the loop actually holds.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8816-the-loop-card-keeps-the-hour.browser.cjs
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
const run=require('./round445-harness.cjs');
run(async({p,boot,pick,files,errors})=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp8816-'));
  const longPath=path.join(dir,'Long.mp4');
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','color=c=black:s=64x36:rate=0.2',
    '-t','3700','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',longPath]);
  const long={name:'Long.mp4',mimeType:'video/mp4',buffer:fs.readFileSync(longPath)};

  const card=()=>p.evaluate(()=>{
    const ins=[...document.querySelectorAll('#lpLoopBox input')];
    return {a:ins[0]?ins[0].value:null,b:ins[1]?ins[1].value:null,
      msg:(document.getElementById('lpLoopMsg')||{}).textContent||'',
      handles:[...document.querySelectorAll('[id*="Handle7587"]')].map(e=>({id:e.id,vt:e.getAttribute('aria-valuetext')}))};
  });
  const typeA=(v)=>p.evaluate(t=>{const i=document.querySelector('#lpLoopBox input');i.value=t;
    i.dispatchEvent(new Event('change',{bubbles:true}));return i.value;},v);
  const typeB=(v)=>p.evaluate(t=>{const i=[...document.querySelectorAll('#lpLoopBox input')][1];i.value=t;
    i.dispatchEvent(new Event('change',{bubbles:true}));return i.value;},v);

  await boot();

  // 1. the hour mark on a 1:01:40 file
  await pick([long]); await p.waitForTimeout(1200);
  await typeA('1:00:00'); await p.waitForTimeout(400);
  let c=await card();
  assert.equal(c.a,'1:00:00','the A box keeps the hour the card line shows ('+c.a+')');
  assert.ok(c.msg.indexOf('A 1:00:00')===0,'and the card line says A 1:00:00 ('+c.msg+')');

  await typeB('1:01:20'); await p.waitForTimeout(500);
  c=await card();
  assert.equal(c.a,'1:00:00','A still reads 1:00:00 ('+c.a+')');
  assert.equal(c.b,'1:01:20','B reads 1:01:20 ('+c.b+')');
  assert.ok(/A 1:00:00/.test(c.msg)&&/B 1:01:20/.test(c.msg),'the card line agrees with both boxes ('+c.msg+')');
  const vts=c.handles.map(h=>h.vt);
  assert.deepEqual(vts,['1:00:00','1:01:20'],'and both handles announce the same times a screen reader can match to the line ('+JSON.stringify(vts)+')');

  // 2. under an hour the card is exactly as it was, hundredths included
  await pick([files[0]]); await p.waitForTimeout(900);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=5;document.getElementById('lpSetA').click();});
  await p.waitForTimeout(300);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=12;document.getElementById('lpSetB').click();});
  await p.waitForTimeout(400);
  c=await card();
  assert.equal(c.a,'0:05','a 35-second file still shows 0:05 ('+c.a+')');
  assert.equal(c.b,'0:12','and 0:12 ('+c.b+')');
  assert.deepEqual(c.handles.map(h=>h.vt),['0:05','0:12'],'and the handles still announce 0:05 and 0:12 ('+JSON.stringify(c.handles.map(h=>h.vt))+')');

  await typeB('12.5'); await p.waitForTimeout(400);
  c=await card();
  assert.deepEqual(c.handles.map(h=>h.vt),['0:05','0:12.5'],'a handle between frames still announces its hundredths ('+JSON.stringify(c.handles.map(h=>h.vt))+')');
  assert.equal(c.b,'0:12.5','and the box shows the end the handle announces, to the hundredth ('+c.b+')');

  fs.rmSync(dir,{recursive:true,force:true});
  assert.deepEqual(errors,[]);
  console.log('PASS the loop card keeps the hour: at 1:00:00 on a 1:01:40 file the A box, the card line and the handle all say 1:00:00, and under an hour the boxes and hundredths are unchanged');
});
