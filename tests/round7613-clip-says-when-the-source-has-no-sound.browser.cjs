// Round 7613: a clip from a source with no audio track came out silent with nothing said about it, so a reader
// could not tell a quiet passage from a file that has no sound at all. The name and the line both say it now.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7613-clip-says-when-the-source-has-no-sound.browser.cjs
const assert=require('node:assert/strict'),cp=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const run=require('./round445-harness.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp7613-'));
const silent=path.join(dir,'quiet.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=12','-t','6','-c:v','libx264','-preset','ultrafast','-crf','36','-pix_fmt','yuv420p','-an','-y',silent]);
process.on('exit',function(){try{fs.rmSync(dir,{recursive:true,force:true});}catch(e){}});
run(async({p,boot,bytes,errors})=>{
  await boot();
  // First the clip that has sound: it must not be marked silent.
  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'voiced.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(400);
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());
  const set=async(id,val)=>{await p.evaluate(([i,x])=>{const e=document.getElementById(i);e.value=x;e.dispatchEvent(new Event('change',{bubbles:true}));},[id,val]);};
  await set('clipAT277','0:01');await set('clipBT277','0:02');
  await p.evaluate(()=>document.getElementById('clipGo277').click());
  await p.waitForFunction(()=>!document.getElementById('clipSave277').hidden,null,{timeout:20000});
  const voiced=await p.evaluate(()=>({name:document.getElementById('clipSave277').getAttribute('download'),
    state:document.getElementById('clipState277').textContent}));
  assert.ok(!/no-sound/.test(voiced.name),'a clip with sound is not marked silent: '+voiced.name);
  assert.ok(!/no audio track/.test(voiced.state),'and its line says nothing about missing sound: "'+voiced.state+'"');

  // Now a file with no audio track at all.
  await p.setInputFiles('#lpFile',silent);
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2&&document.querySelector('#lpVideo').duration>4);
  await p.waitForTimeout(400);
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());
  await set('clipAT277','0:01');await set('clipBT277','0:02');
  await p.evaluate(()=>document.getElementById('clipGo277').click());
  await p.waitForFunction(()=>!document.getElementById('clipSave277').hidden,null,{timeout:20000});
  const mute=await p.evaluate(()=>({name:document.getElementById('clipSave277').getAttribute('download'),
    state:document.getElementById('clipState277').textContent}));
  assert.match(mute.name,/-no-sound\.webm$/,'a silent source is marked in the name: '+mute.name);
  assert.match(mute.state,/This file has no audio track, so the clip is silent\./,'and said plainly in the line: "'+mute.state+'"');
  assert.deepEqual(errors,[]);
  console.log('PASS: the silent source is named "'+mute.name+'" and said plainly, the voiced one is left alone ('+voiced.name+')');
});
