// Round 7609: the clip recorder had its own A and B marks, so a practice loop marked in the loop box was not
// necessarily the span that got saved - two spans on screen, one of them invisible. The loop card's own button
// hands the loop's A and B to the recorder and starts it, so the span the reader sees is the span written.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7609-loop-span-is-the-clip.browser.cjs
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

  const btn=()=>p.evaluate(()=>{const b=document.querySelector('#lpLoopClip7609');
    return b?{label:b.textContent.trim(),disabled:b.disabled}:null;});
  const hint=()=>p.evaluate(()=>{const h=document.querySelector('#lpLoopClipHint7609');return h?h.textContent.trim():null;});

  const cold=await btn();
  assert.ok(cold,'the loop card has a button that saves its span as a clip');
  assert.equal(cold.disabled,true,'with no loop set it is disabled: '+cold.disabled);
  assert.match(await hint(),/real time/i,'and the note beside it says the recording runs in real time, before any press: "'+await hint()+'"');

  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=2;});
  await p.waitForTimeout(200);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=4;});
  await p.waitForTimeout(200);
  await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(200);
  const armed=await btn();
  assert.equal(armed.disabled,false,'with a loop set the button is live: '+armed.disabled);

  await p.evaluate(()=>document.querySelector('#lpLoopClip7609').click());
  await p.waitForTimeout(400);
  const started=await p.evaluate(()=>({open:document.querySelector('#clipCut277').open,
    a:document.querySelector('#clipAT277').value,b:document.querySelector('#clipBT277').value,
    state:document.querySelector('#clipState277').textContent}));
  assert.equal(started.open,true,'the recorder panel opens so the reader sees it working');
  assert.equal(started.a,'0:02','its start is the loop\'s A: '+started.a);
  assert.equal(started.b,'0:04','and its end is the loop\'s B: '+started.b);
  assert.match(started.state,/\/ 0:02/,'and the recording runs over that span only, two seconds: "'+started.state+'"');

  await p.waitForFunction(()=>/Clip ready/.test((document.querySelector('#clipState277')||{}).textContent||''),null,{timeout:20000});
  const done=await p.evaluate(()=>({state:document.querySelector('#clipState277').textContent,
    name:document.querySelector('#clipSave277').getAttribute('download'),
    href:(document.querySelector('#clipSave277').href||'').slice(0,5)}));
  assert.equal(done.href,'blob:','a real file is offered for download');
  assert.ok(/^A-clip-0m02s-to-0m04s\.webm$/.test(done.name),'named after the source and the span: '+done.name);

  assert.deepEqual(errors,[]);
  console.log('PASS: the loop card saves its own A-B span ('+started.a+' to '+started.b+') as '+done.name+', with the real-time note shown before the press');
});
