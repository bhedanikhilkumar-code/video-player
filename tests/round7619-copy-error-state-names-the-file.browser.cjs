// Round 7619: "Copy error state" copied one bare word - "Unsupported" - with no file name, no code number and
// no detail, so the message a person pasted into a report could not say which file failed or what the player
// had said about it. It now copies the file, the code word and its number, and the sentence the player already
// shows. With no error it copies nothing and says so instead of putting "None" on the clipboard, which reads
// like an error code to whoever receives it.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7619-copy-error-state-names-the-file.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,files,errors})=>{
  await boot();
  // Capture what the chip hands over without depending on a real clipboard permission.
  await p.evaluate(()=>{window.__copied=[]; if(navigator.clipboard) navigator.clipboard.writeText=function(t){window.__copied.push(String(t)); return Promise.resolve();};});
  const copied=()=>p.evaluate(()=>window.__copied.slice());
  const toastText=()=>p.evaluate(()=>{const t=document.querySelector('#vpToast');return t?(t.textContent||'').trim():'';});

  // No error yet: pressing the chip must not put anything on the clipboard.
  const bad={name:'Broken.mp4',mimeType:'video/mp4',buffer:Buffer.from('this is not a video at all\n'.repeat(60))};
  await p.locator('#lpFile').setInputFiles([files[0],bad,files[1]]);
  await p.waitForTimeout(900);
  await p.evaluate(()=>document.querySelector('#lpCopyErrBtn').click());
  await p.waitForTimeout(500);
  assert.deepEqual(await copied(),[],'with no error nothing is copied - not the word "None"');
  assert.match(await toastText(),/no error to copy/i,'and the chip says why: "'+await toastText()+'"');

  // Open the broken file, then copy: the message must name the file, the code and what the player said.
  await p.evaluate(()=>document.querySelector('button[data-file-index="1"]').click());
  await p.waitForFunction(()=>{const e=document.querySelector('#lpFileErr');return e&&!e.hidden;},null,{timeout:8000});
  await p.evaluate(()=>{window.__copied=[]; document.querySelector('#lpCopyErrBtn').click();});
  await p.waitForTimeout(600);
  const out=await copied();
  assert.equal(out.length,1,'one press copies one message');
  const txt=out[0];
  assert.match(txt,/^Broken\.mp4 - Unsupported \(media error 4\)/,'the message starts with the file and the code: "'+txt+'"');
  assert.match(txt,/This file could not be played\./,'and carries the sentence the player shows: "'+txt+'"');
  assert.ok(txt.length>60,'it is a message, not a word: '+txt.length+' characters');

  // A file that plays leaves nothing to copy either.
  await p.evaluate(()=>document.querySelector('button[data-file-index="0"]').click());
  await p.waitForFunction(()=>{const v=document.querySelector('#lpVideo');const e=document.querySelector('#lpFileErr');return v.readyState>=2&&e&&e.hidden;},null,{timeout:8000});
  await p.evaluate(()=>{window.__copied=[]; document.querySelector('#lpCopyErrBtn').click();});
  await p.waitForTimeout(500);
  assert.deepEqual(await copied(),[],'a file that plays copies nothing');

  assert.deepEqual(errors,[]);
  console.log('PASS Copy error state names the file, the code and the sentence, and copies nothing when there is no error');
});
