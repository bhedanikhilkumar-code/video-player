// Round 8811 (pin, test only): shift-dragging a stretch on the seek bar sets a practice loop.
// This path had no test, and round 8810 put the bar's press through a single choke point that every pointer event
// on the bar now goes through - so the stretch-to-loop gesture needed a pin of its own. It shares the bar with the
// scrub and the loop handles, which is exactly why it is worth holding still.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8811-seekbar-shift-drag-sets-loop.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
run(async({p,boot,pick,files,errors})=>{
  // the bar sits deep in a long panel: scroll it to the middle of the viewport, wait for the page to stop moving,
  // and prove the press will land on the bar itself before pressing - otherwise the click goes nowhere and the
  // unchanged card looks like a defect.
  const barBox=async()=>{
    for(let i=0;i<3;i++){
      const box=await p.evaluate(()=>{
        const bar=document.querySelector('#lpSeekBar');
        bar.scrollIntoView({block:'center'});
        return new Promise(res=>{
          let last=null,same=0;
          const t=setInterval(()=>{
            const y=window.scrollY;
            if(y===last)same++;else{same=0;last=y;}
            if(same>=4){clearInterval(t);
              const r=bar.getBoundingClientRect(),cy=r.y+r.height/2;
              const hit=document.elementFromPoint(r.x+r.width/2,cy);
              res({x:r.x,y:cy,w:r.width,hit:hit?(hit.id||hit.tagName):null});}
          },40);
        });
      });
      if(box.hit==='lpSeekBar') return box;
      await p.waitForTimeout(400);
    }
    throw new Error('the seek bar could not be brought under the pointer');
  };
  const loopLine=()=>p.evaluate(()=>document.getElementById('lpLoopMsg').textContent.replace(/\s+/g,' ').trim());
  const toastText=()=>p.evaluate(()=>document.getElementById('vpToast').textContent.replace(/\s+/g,' ').trim());

  await boot(); await pick([files[0]]); await p.waitForTimeout(800);
  let box=await barBox();

  // 1. a real stretch: 20% to 40% of a 35s file is 0:07 to 0:14
  await p.keyboard.down('Shift');
  await p.mouse.move(box.x+box.w*0.2,box.y);
  await p.mouse.down();
  await p.mouse.move(box.x+box.w*0.4,box.y,{steps:8});
  await p.mouse.up();
  await p.keyboard.up('Shift');
  await p.waitForTimeout(800);
  let line=await loopLine();
  assert.match(line,/^A 0:07 \/ B 0:14/,'the drag sets A and B where it was drawn: "'+line+'"');
  assert.match(line,/Loop active/,'and the loop is active: "'+line+'"');
  assert.equal(await toastText(),'Practice loop set from the waveform','the card says what happened');
  const t=await p.evaluate(()=>+document.querySelector('#lpVideo').currentTime.toFixed(2));
  assert.ok(t>=6.5&&t<=14.5,'the playhead is inside the loop it just set ('+t+')');

  // 2. a drag shorter than the half-second floor is refused, says so, and leaves the loop alone
  box=await barBox();
  await p.keyboard.down('Shift');
  await p.mouse.move(box.x+box.w*0.6,box.y);
  await p.mouse.down();
  await p.mouse.move(box.x+box.w*0.6+3,box.y,{steps:2});
  await p.mouse.up();
  await p.keyboard.up('Shift');
  await p.waitForTimeout(600);
  assert.equal(await toastText(),'Drag a longer stretch - a loop needs at least half a second.','a too-short drag says so');
  assert.match(await loopLine(),/^A 0:07 \/ B 0:14/,'and the loop it did not replace is still there: "'+await loopLine()+'"');

  assert.deepEqual(errors,[]);
  console.log('PASS shift-dragging the seek bar sets a practice loop where it was drawn, and a too-short drag is refused without disturbing it');
});
