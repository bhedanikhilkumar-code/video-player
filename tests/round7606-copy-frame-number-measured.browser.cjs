// Round 7606: Copy frame number multiplied the time by the chosen frame rate, so on a file that is not that rate
// it counted frames the file does not have - 45 for a moment the 12 frames a second file calls frame 18. It now
// divides by the same step the Step back / Step forward buttons use: the file's own measured frame size, unless a
// size is picked by hand. Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7605-copy-frame-number-measured.browser.cjs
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
  await p.evaluate(()=>{
    window.__cp=[];
    Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__cp.push(t);return Promise.resolve();}},configurable:true});
    const v=document.querySelector('#lpVideo'); v.pause(); v.currentTime=1.5;
  });
  await p.waitForTimeout(150);
  const copy=async()=>{await p.evaluate(()=>{window.__cp=[];document.querySelector('#lpCopyFrameBtn').click();});await p.waitForTimeout(200);return (await p.evaluate(()=>window.__cp))[0];};

  // Nothing measured yet: the 30 fps default still decides, exactly as before.
  const guessed=await copy();
  assert.equal(guessed,'45','before the file has played the 30 fps default still gives frame 45: '+guessed);

  // Play a moment so the frame size is measured, then the number is the frame the picture is really on.
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.play();});
  await p.waitForFunction(()=>/own frame, measured/.test((document.querySelector('#lpFrameHint')||{}).textContent||''),null,{timeout:10000});
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=1.5;});
  await p.waitForTimeout(150);
  const measured=await copy();
  assert.equal(measured,'18','the 12 frames a second file calls 1.5 s frame 18, not 45: '+measured);
  const toast=await p.evaluate(()=>{const t=document.querySelector('#vpToast');return t?t.textContent.trim():'';});
  assert.match(toast,/18/,'and the toast names the same number: "'+toast+'"');

  // A size picked by hand still decides, exactly as before.
  await p.evaluate(()=>{const s=document.querySelector('#lpFps');s.value='24';s.dispatchEvent(new Event('change',{bubbles:true}));});
  const hand=await copy();
  assert.equal(hand,'36','a hand-picked 24 fps gives frame 36 for 1.5 s: '+hand);

  assert.deepEqual(errors,[]);
  console.log('PASS: Copy frame number counts the frames the file has ('+measured+'), not the ones the 30 fps default imagined ('+guessed+'), and a hand-picked size still wins ('+hand+')');
});
