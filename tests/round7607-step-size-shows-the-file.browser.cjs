// Round 7607: once the player measures the file's frame size, the Step size picker still said 30 fps while the
// step was the file's own 12, so the one control that names a rate named the wrong one. The picker now carries
// the file's own rate as its first choice and is on it until a reader picks a number instead.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7607-step-size-shows-the-file.browser.cjs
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
  const rate=()=>p.evaluate(()=>{const s=document.querySelector('#lpFps');
    return {value:s.value,text:s.options[s.selectedIndex].textContent,count:s.options.length,
      fileOption:!!s.querySelector('option[value="file"]'),hint:document.querySelector('#lpFrameHint').textContent};});

  const fresh=await rate();
  assert.equal(fresh.value,'30','before anything has played the picker still says its own 30 fps default: '+fresh.value);
  assert.equal(fresh.fileOption,false,'and there is no "from this file" choice before the file has been measured');

  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.play();});
  await p.waitForFunction(()=>/own frame, measured/.test((document.querySelector('#lpFrameHint')||{}).textContent||''),null,{timeout:10000});
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());
  const measured=await rate();
  assert.equal(measured.value,'file','once measured the picker moves to the file\'s own rate: '+measured.value);
  assert.match(measured.text,/From this file \(12 fps\)/,'and it names the rate it is using: "'+measured.text+'"');
  assert.ok(measured.count>fresh.count,'the choice is added, not swapped in for one of the rates');
  assert.match(measured.hint,/own frame, measured/,'with the hint saying the same thing');

  // A number picked by hand still wins, and the picker says so.
  await p.evaluate(()=>{const s=document.querySelector('#lpFps');s.value='24';s.dispatchEvent(new Event('change',{bubbles:true}));});
  const hand=await rate();
  assert.equal(hand.value,'24','picking 24 fps selects it: '+hand.value);
  assert.match(hand.hint,/approximate/i,'and the hint goes back to the approximate wording: "'+hand.hint+'"');
  const stepBy=async()=>{await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=5;});await p.waitForTimeout(120);
    const a=await p.evaluate(()=>document.querySelector('#lpVideo').currentTime);
    await p.evaluate(()=>document.querySelector('#lpFrameNext').click());await p.waitForTimeout(200);
    return (await p.evaluate(()=>document.querySelector('#lpVideo').currentTime))-a;};
  const handStep=await stepBy();
  assert.ok(handStep>0.028&&handStep<0.058,'and the step is 1/24 s: '+handStep.toFixed(4));

  // Choosing the file's own rate again brings the measured step back.
  await p.evaluate(()=>{const s=document.querySelector('#lpFps');s.value='file';s.dispatchEvent(new Event('change',{bubbles:true}));});
  const back=await rate();
  assert.equal(back.value,'file','the file\'s own rate can be chosen again: '+back.value);
  assert.match(back.hint,/own frame, measured/,'and the hint follows it: "'+back.hint+'"');
  const fileStep=await stepBy();
  assert.ok(fileStep>0.06&&fileStep<0.11,'with the measured step back: '+fileStep.toFixed(4));

  assert.deepEqual(errors,[]);
  console.log('PASS: the Step size picker names the file\'s own 12 fps once it is measured, a picked 24 fps wins ('+handStep.toFixed(4)+' s), and the file\'s rate steps one frame again ('+fileStep.toFixed(4)+' s)');
});
