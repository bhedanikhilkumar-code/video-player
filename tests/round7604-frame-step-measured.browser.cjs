// Round 7604: the Precision controls already had Step back / Step forward and a Step size picker, and the comma
// and period keys press them - the extra chips round 7603 added beside them were a second control for the same
// thing and are gone. The step itself was always one over the picked rate, so on a 12 frames a second file the
// default 30 fps moved a third of a frame and the hint could only say it was approximate. It now uses the file's
// own measured frame size until a size is picked by hand, and the keys come along because they press the same
// buttons. Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7604-frame-step-measured.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes,errors})=>{
  await boot();
  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'A.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(300);
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());

  const ui=await p.evaluate(()=>({dup:!!document.querySelector('#lpFrameRow7603')||!!document.querySelector('#lpFrameFwd7603'),
    back:!!document.querySelector('#lpFrameBack'),next:!!document.querySelector('#lpFrameNext'),
    hint:(document.querySelector('#lpFrameHint')||{}).textContent||'',fps:(document.querySelector('#lpFps')||{}).value}));
  assert.equal(ui.dup,false,'the duplicate frame chips from round 7603 are gone');
  assert.ok(ui.back&&ui.next,'the Precision controls keep Step back and Step forward');
  assert.equal(ui.fps,'30','the step size starts at its own 30 fps default');
  assert.match(ui.hint,/approximate/i,'before the file has played the hint still says the step is approximate: "'+ui.hint+'"');

  const at=()=>p.evaluate(()=>document.querySelector('#lpVideo').currentTime);
  const stepBy=async(how)=>{
    await p.evaluate(t=>{document.querySelector('#lpVideo').currentTime=t;},5);
    await p.waitForTimeout(120);
    const a=await at();
    if (how==='key') await p.keyboard.press('.'); else await p.evaluate(()=>document.querySelector('#lpFrameNext').click());
    await p.waitForTimeout(220);
    return (await at())-a;
  };

  // Nothing measured yet: the step is the picked rate, 1/30 of a second.
  const guessed=await stepBy('click');
  assert.ok(guessed>0.020&&guessed<0.047,'before the file has played the step is the 30 fps default: '+guessed.toFixed(4));

  // Play a moment so the frame size can be measured, then the step is the file's own frame.
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.play();});
  await p.waitForFunction(()=>/own frame, measured/.test((document.querySelector('#lpFrameHint')||{}).textContent||''),null,{timeout:10000});
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());
  const hint=await p.evaluate(()=>document.querySelector('#lpFrameHint').textContent);
  assert.match(hint,/this file's own frame, measured while it plays/,'the hint stops apologising once it knows the size: "'+hint+'"');

  const measured=await stepBy('click');
  assert.ok(measured>0.06&&measured<0.11,'the measured 12 frames a second step is one frame, not the 33 ms guess: '+measured.toFixed(4));
  const byKey=await stepBy('key');
  assert.ok(byKey>0.06&&byKey<0.11,'and the period key steps the same distance, because it presses the same button: '+byKey.toFixed(4));

  // A size picked by hand still wins, exactly as before.
  await p.evaluate(()=>{const s=document.querySelector('#lpFps');s.value='24';s.dispatchEvent(new Event('change',{bubbles:true}));});
  const handHint=await p.evaluate(()=>document.querySelector('#lpFrameHint').textContent);
  assert.match(handHint,/approximate/i,'picking a size by hand brings the approximate wording back: "'+handHint+'"');
  const hand=await stepBy('click');
  assert.ok(hand>0.028&&hand<0.058,'and the hand-picked 24 fps step is 1/24 of a second: '+hand.toFixed(4));

  assert.deepEqual(errors,[]);
  console.log('PASS: the frame step measures the file ('+measured.toFixed(4)+' s) instead of trusting the 30 fps default ('+guessed.toFixed(4)+' s), keys and buttons the same, hand-picked size still wins');
});
