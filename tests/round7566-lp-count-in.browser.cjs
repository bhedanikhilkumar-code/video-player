// Round 7566: a drill that starts the instant you press Restart gives no time to get the instrument up. With
// Count in on, Restart waits three beats. Any adjustment, Escape or a tap cancels it, so a pass can never start
// while the user is still changing the loop.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7566-lp-count-in.browser.cjs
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
  const st=()=>p.evaluate(()=>({paused:document.querySelector('#lpVideo').paused,
    t:Math.round(document.querySelector('#lpVideo').currentTime*10)/10,
    msg:document.querySelector('#lpCountInMsg7566').textContent,
    hidden:document.querySelector('#lpCountInMsg7566').hidden,
    chip:document.querySelector('#lpCountIn7566').getAttribute('aria-pressed')}));
  const restart=async()=>{await p.evaluate(()=>document.querySelector('#lpRestartDrill7556').click());};
  await pickAs('A.mp4',1700000000000);
  assert.equal(await p.evaluate(()=>!!document.querySelector('#lpCountIn7566')),true,'the loop box has a Count in chip');
  assert.equal((await st()).chip,'false','it starts off');
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5.6;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetB').click()); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpCountIn7566').click()); await p.waitForTimeout(200);
  assert.equal((await st()).chip,'true','the chip turns on');
  await restart(); await p.waitForTimeout(200);
  const first=await st();
  assert.equal(first.hidden,false,'the count is shown');
  assert.match(first.msg,/3/,'starting at three: '+first.msg);
  assert.equal(first.paused,true,'and nothing is playing yet');
  await p.waitForTimeout(1000);
  assert.equal((await st()).paused,true,'still not playing a second in');
  await p.waitForTimeout(1800);
  const third=await st();
  assert.equal(third.hidden,true,'the count is gone when it finishes');
  assert.equal(third.paused,false,'and the drill is running');
  assert.ok(Math.abs(third.t-5)<0.9,'from the loop start, at '+third.t);
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());
  await restart(); await p.waitForTimeout(300);
  await p.keyboard.press('Escape'); await p.waitForTimeout(2200);
  const esc=await st();
  assert.equal(esc.hidden,true,'Escape clears the count');
  assert.equal(esc.paused,true,'and nothing starts');
  await restart(); await p.waitForTimeout(300);
  await p.mouse.click(5,5); await p.waitForTimeout(2200);
  const tap=await st();
  assert.equal(tap.hidden,true,'a tap clears the count');
  assert.equal(tap.paused,true,'and nothing starts');
  await restart(); await p.waitForTimeout(300);
  await p.evaluate(()=>document.querySelector('#lpTrimRow7558 .chip[data-trim="b+"]').click()); await p.waitForTimeout(2200);
  const adj=await st();
  assert.equal(adj.hidden,true,'adjusting the loop clears the count');
  assert.equal(adj.paused,true,'and nothing starts while the user is still adjusting');
  assert.deepEqual(errors,[]);
  console.log('PASS: Count in waits three beats before a drill starts, and Escape, a tap or any adjustment cancels it');
});
