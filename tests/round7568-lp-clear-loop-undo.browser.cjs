// Round 7568: Clear loop is the only destructive button in the loop box. It now offers the app's own Undo note,
// which also means Alt+Z undoes it, and it puts back A, B, the pass count and the ladder shape together. A new
// Set A or another file closes that window instead of letting the old loop come back over the new one.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7568-lp-clear-loop-undo.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,errors,bytes})=>{
  await boot();
  const b64=bytes.toString('base64');
  const pickAs=async(name,modified)=>{
    await p.evaluate(async ({b64,name,modified})=>{
      const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
      const f=new File([bin],name,{type:'video/mp4',lastModified:modified});
      const dt=new DataTransfer(); dt.items.add(f);
      const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
    },{b64,name,modified});
    await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
    await p.waitForTimeout(500);
  };
  const st=()=>p.evaluate(()=>({
    a:document.querySelector('#lpLoopAT').value, b:document.querySelector('#lpLoopBT').value,
    msg:document.querySelector('#lpLoopMsg').textContent,
    count:[...document.querySelectorAll('#lpLoopCountRow278 .chip')].filter(c=>c.getAttribute('aria-pressed')==='true').map(c=>c.dataset.n),
    step:[...document.querySelectorAll('#lpLadderRow7554 .chip[data-step]')].filter(c=>c.getAttribute('aria-pressed')==='true').map(c=>c.dataset.step),
    hold:[...document.querySelectorAll('#lpLadderHoldRow7561 .chip[data-hold]')].filter(c=>c.getAttribute('aria-pressed')==='true').map(c=>c.dataset.hold),
    undo:(()=>{const b=document.querySelector('#vpToast .vp-undo');return b?b.textContent:null;})()}));
  const seek=t=>p.evaluate(n=>{document.querySelector('#lpVideo').currentTime=n;},t);
  const setLoop=async()=>{
    await seek(5); await p.waitForTimeout(250); await p.evaluate(()=>document.querySelector('#lpSetA').click());
    await seek(12); await p.waitForTimeout(250); await p.evaluate(()=>document.querySelector('#lpSetB').click()); await p.waitForTimeout(250);
    await p.evaluate(()=>document.querySelector('#lpLoopCountRow278 .chip[data-n="3"]').click());
    await p.evaluate(()=>document.querySelector('#lpLadderRow7554 .chip[data-step="10"]').click());
    await p.evaluate(()=>document.querySelector('#lpLadderHoldRow7561 .chip[data-hold="2"]').click());
    await p.waitForTimeout(250);
  };
  await pickAs('A.mp4',1700000000000);
  await setLoop();
  const full=await st();
  assert.equal(full.count[0],'3','the drill is set up before clearing');
  await p.evaluate(()=>document.querySelector('#lpLoopClear').click()); await p.waitForTimeout(400);
  const cleared=await st();
  assert.ok(!/Loop active/.test(cleared.msg),'Clear loop clears the loop');
  assert.match(String(cleared.undo),/Undo/,'and offers the Undo note: '+cleared.undo);
  await p.evaluate(()=>document.querySelector('#vpToast .vp-undo').click()); await p.waitForTimeout(500);
  const back=await st();
  assert.equal(back.a,'0:05','Undo puts A back: '+back.a);
  assert.equal(back.b,'0:12','and B: '+back.b);
  assert.equal(back.count[0],'3','and the pass count: '+back.count);
  assert.equal(back.step[0],'10','and the ladder step: '+back.step);
  assert.equal(back.hold[0],'2','and the hold: '+back.hold);
  assert.match(back.msg,/Loop active/,'and the loop runs again');
  await p.evaluate(()=>document.querySelector('#lpLoopClear').click()); await p.waitForTimeout(400);
  await p.keyboard.press('Alt+z'); await p.waitForTimeout(600);
  const altz=await st();
  assert.equal(altz.a,'0:05','Alt+Z undoes the clear too: '+altz.a);
  assert.equal(altz.count[0],'3','with the pass count: '+altz.count);
  await p.evaluate(()=>document.querySelector('#lpLoopClear').click()); await p.waitForTimeout(400);
  await seek(20); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click()); await p.waitForTimeout(400);
  const afterSetA=await st();
  assert.equal(afterSetA.undo,null,'setting a new A takes the Undo away: '+afterSetA.undo);
  assert.equal(afterSetA.a,'0:20','and the new A stands: '+afterSetA.a);
  await p.evaluate(()=>document.querySelector('#lpLoopClear').click()); await p.waitForTimeout(400);
  await pickAs('B.mp4',1700000005000);
  const other=await st();
  assert.equal(other.undo,null,'another file takes the Undo away: '+other.undo);
  assert.deepEqual(errors,[]);
  console.log('PASS: Clear loop offers an Undo that restores A, B, the count and the ladder, and a new loop or file closes it');
});
