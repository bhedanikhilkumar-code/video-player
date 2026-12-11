// Round 7612: a clip was named after the source only, so every clip of the same file was "song-clip.webm" and the
// browser added "(1)" for the second. The name now carries the span it holds, in the same shape the frame tools
// use for their files. Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7612-clip-named-source-and-span.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes,errors})=>{
  await boot();
  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'lecture.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(400);
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());
  const set=async(id,val)=>{await p.evaluate(([i,x])=>{const e=document.getElementById(i);e.value=x;e.dispatchEvent(new Event('change',{bubbles:true}));},[id,val]);};
  await set('clipAT277','0:01');await set('clipBT277','0:03');
  await p.evaluate(()=>document.getElementById('clipGo277').click());
  await p.waitForFunction(()=>!document.getElementById('clipSave277').hidden,null,{timeout:20000});
  const name=await p.evaluate(()=>document.getElementById('clipSave277').getAttribute('download'));
  assert.equal(name,'lecture-clip-0m01s-to-0m03s.webm','the file is named after the source and the span it holds: '+name);
  await set('clipAT277','0:05');await set('clipBT277','0:06');
  await p.evaluate(()=>document.getElementById('clipGo277').click());
  await p.waitForFunction(()=>/0m05s-to-0m06s/.test(document.getElementById('clipSave277').getAttribute('download')||''),null,{timeout:20000});
  const second=await p.evaluate(()=>document.getElementById('clipSave277').getAttribute('download'));
  assert.equal(second,'lecture-clip-0m05s-to-0m06s.webm','and a second clip of the same file gets its own name: '+second);
  assert.deepEqual(errors,[]);
  console.log('PASS: clips are named source plus span ('+name+' and '+second+')');
});
