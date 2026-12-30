// Round 8817: the loop line adds up. It prints its own arithmetic - the two ends and the length between them - so
// the ends have to carry the length's precision. lfmt floors, and every trim chip moves an end by a quarter second
// (7558), so two presses of B+ on a 7-second loop left the line saying "A 0:05  / B 0:12 · 7.5s": a loop starting
// at five seconds, seven and a half long, ending at 0:12. The edge handles said 0:12.5 at the same moment.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8817-the-loop-line-adds-up.browser.cjs
const assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),cp=require('child_process');
const run=require('./round445-harness.cjs');
run(async({p,boot,pick,files,errors})=>{
  const msg=()=>p.evaluate(()=>document.getElementById('lpLoopMsg').textContent);
  const boxes=()=>p.evaluate(()=>[...document.querySelectorAll('#lpLoopBox input')].map(i=>i.value));
  const handles=()=>p.evaluate(()=>[...document.querySelectorAll('[id*="Handle7587"]')].map(e=>e.getAttribute('aria-valuetext')));
  const trim=async(d)=>{await p.evaluate(s=>document.querySelector('#lpTrimRow7558 .chip[data-trim="'+s+'"]').click(),d);await p.waitForTimeout(250);};
  const typeB=async(v)=>{await p.evaluate(t=>{const i=[...document.querySelectorAll('#lpLoopBox input')][1];
    i.value=t;i.dispatchEvent(new Event('change',{bubbles:true}));},v);await p.waitForTimeout(400);};

  await boot(); await pick([files[0]]); await p.waitForTimeout(900);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=5;document.getElementById('lpSetA').click();});
  await p.waitForTimeout(300);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=12;document.getElementById('lpSetB').click();});
  await p.waitForTimeout(400);

  // 1. whole seconds are exactly what they were
  let m=await msg();
  assert.match(m,/^A 0:05\s+\/ B 0:12 · 7s · Loop active/,'a whole-second loop reads as it always did ('+m+')');

  // 2. two trims, the way a user shapes a passage: the line must not still say B 0:12
  await trim('b+'); await trim('b+');
  m=await msg();
  assert.match(m,/B 0:12\.5/,'after two quarter-second trims the line says B 0:12.5 ('+m+')');
  assert.match(m,/· 7\.5s ·/,'and the length it says is 7.5s ('+m+')');
  assert.deepEqual(await handles(),['0:05','0:12.5'],'the handles say the same as the line ('+JSON.stringify(await handles())+')');
  assert.deepEqual(await boxes(),['0:05','0:12.5'],'and the boxes show the same end the line and the handles do ('+JSON.stringify(await boxes())+')');

  // 2b. the box is the editable record of the loop: pressing Enter in it must not undo the trim
  await p.evaluate(()=>{const i=[...document.querySelectorAll('#lpLoopBox input')][1];
    i.value=i.value;i.dispatchEvent(new Event('change',{bubbles:true}));});
  await p.waitForTimeout(400);
  m=await msg();
  assert.match(m,/B 0:12\.5/,'re-entering the box it filled leaves the trimmed end where it was ('+m+')');
  assert.deepEqual(await boxes(),['0:05','0:12.5'],'and the box still reads the same ('+JSON.stringify(await boxes())+')');

  // 3. a typed end between seconds reads the same way
  await typeB('6.5');
  m=await msg();
  assert.match(m,/A 0:05\s+\/ B 0:06\.5 · 1\.5s · Loop active/,'a typed 6.5 reads B 0:06.5 with its 1.5s length ('+m+')');

  // 4. and past the hour, where the same line has to keep both the hour and the fraction
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp8817-')),lp=path.join(dir,'Long.mp4');
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','color=c=black:s=64x36:rate=0.2',
    '-t','3700','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',lp]);
  await pick([{name:'Long.mp4',mimeType:'video/mp4',buffer:fs.readFileSync(lp)}]); await p.waitForTimeout(1200);
  await p.evaluate(()=>{const i=document.querySelector('#lpLoopBox input');i.value='1:00:00';i.dispatchEvent(new Event('change',{bubbles:true}));});
  await p.waitForTimeout(350);
  await typeB('1:01:20.5');
  m=await msg();
  assert.match(m,/A 1:00:00\s+\/ B 1:01:20\.5/,'an hour-long file keeps the hour and the half second ('+m+')');
  fs.rmSync(dir,{recursive:true,force:true});

  assert.deepEqual(errors,[]);
  console.log('PASS the loop line adds up: its ends carry the precision of its length, so two quarter-second trims read B 0:12.5 with a 7.5s loop, and whole seconds are unchanged');
});
