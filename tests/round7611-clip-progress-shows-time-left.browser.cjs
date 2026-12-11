// Round 7611: the progress line said how far into the span the recording was but never how long was left, which
// is the number someone watching a real-time recording is waiting on.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7611-clip-progress-shows-time-left.browser.cjs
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
  await p.waitForTimeout(400);
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());

  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=1;});
  await p.waitForTimeout(200);
  await p.evaluate(()=>document.querySelector('#clipA277').click());
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=6;});
  await p.waitForTimeout(200);
  await p.evaluate(()=>document.querySelector('#clipB277').click());
  await p.waitForTimeout(200);
  await p.evaluate(()=>document.querySelector('#clipGo277').click());

  const line=()=>p.evaluate(()=>document.querySelector('#clipState277').textContent);
  await p.waitForFunction(()=>/left/.test(document.querySelector('#clipState277').textContent||''),null,{timeout:8000});
  const first=await line();
  assert.match(first,/Recording clip · \d+:\d\d \/ 0:05 \(\d+%\) · \d+:\d\d left/,'the line reads elapsed / span (percent) and the time left: "'+first+'"');
  const leftOf=s=>{const m=s.match(/(\d+):(\d\d) left/);return m?Number(m[1])*60+Number(m[2]):null;};
  const l1=leftOf(first);
  assert.ok(l1!==null&&l1<=5,'the time left starts at or under the five second span: '+l1);

  await p.waitForTimeout(1200);
  const second=await line();
  const l2=leftOf(second);
  assert.ok(l2!==null&&l2<l1,'and it counts down as the recording runs: '+l1+' -> '+l2+' ("'+second+'")');

  await p.evaluate(()=>document.querySelector('#clipStop7610').click());
  await p.waitForFunction(()=>/Stopped early/.test(document.querySelector('#clipState277').textContent||''),null,{timeout:15000});
  assert.deepEqual(errors,[]);
  console.log('PASS: the progress line counts down ('+l1+' s left -> '+l2+' s left) beside elapsed, span and percent');
});
