// Round 7598: a chip beside the frame steps saves the frame at the playhead as a PNG named with the source
// and the time. A source whose host does not allow it cannot be captured at all, and that says so plainly
// instead of saving a blank picture or doing nothing - both shapes of the refusal are checked here.
// Run: node tests/round7598-lp-save-frame.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes,errors})=>{
  await boot();
  const toastText=()=>p.evaluate(()=>{const t=document.querySelector('#vpToast');return t?t.textContent.trim():'';});
  const savedCount=()=>p.evaluate(()=>window.__saved.length);
  await p.evaluate(()=>{
    window.__saved=[];
    HTMLAnchorElement.prototype.click=function(){ window.__saved.push({download:this.download,href:this.href}); };
  });
  const btn=await p.$('#lpSaveFrame7598');
  assert.ok(btn,'the save-frame chip is beside the frame steps');

  await p.evaluate(()=>document.querySelector('#lpSaveFrame7598').click());
  await p.waitForTimeout(350);
  assert.match(await toastText(),/Open a video first/,'with nothing open it says so: "'+await toastText()+'"');
  assert.equal(await savedCount(),0,'and saves nothing');

  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'A.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(400);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;});
  await p.waitForTimeout(350);
  await p.evaluate(()=>document.querySelector('#lpSaveFrame7598').click());
  await p.waitForFunction(()=>window.__saved.length===1,null,{timeout:8000});
  const saved=await p.evaluate(async()=>{
    const s=window.__saved[0];
    const r=await fetch(s.href), buf=await r.arrayBuffer(), u=new Uint8Array(buf);
    return {name:s.download,size:u.length,sig:Array.from(u.slice(0,8))};
  });
  assert.match(saved.name,/^A-0m05s\.png$/,'the name carries the source and the time: '+saved.name);
  assert.deepEqual(saved.sig,[137,80,78,71,13,10,26,10],'and the file really is a PNG');
  assert.ok(saved.size>5000,'with a picture in it, not a blank: '+saved.size+' bytes');
  assert.match(await toastText(),/Frame saved/,'and it says it saved: "'+await toastText()+'"');

  // a tainted canvas refuses in two ways: the call throws, or the callback gets no blob
  await p.evaluate(()=>{
    window.__origToBlob=HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob=function(){ throw new DOMException('tainted','SecurityError'); };
  });
  // Round 14971 (w3-storage): the refusal was checked 400 ms after the click, but the success toast from the save
  // above still holds the toast line for about a second and a half, so this read the sentence of the save that had
  // already happened ("Frame saved as a download.") and called a correct refusal a red. Measured on the tip: the
  // refusal sentence appears at about 1.5 s and the slot clears by 2.5 s. The guard waits for the sentence itself.
  await p.evaluate(()=>document.querySelector('#lpSaveFrame7598').click());
  await p.waitForFunction(()=>/does not allow its picture to be saved/.test((document.querySelector('#vpToast')||{}).textContent||''),null,{timeout:6000})
    .catch(()=>{});
  assert.match(await toastText(),/does not allow its picture to be saved/,'a source that refuses says so plainly: "'+await toastText()+'"');
  assert.equal(await savedCount(),1,'and nothing is saved');
  await p.evaluate(()=>{ HTMLCanvasElement.prototype.toBlob=function(cb){ cb(null); }; });
  await p.evaluate(()=>document.querySelector('#lpSaveFrame7598').click());
  await p.waitForFunction(()=>/does not allow its picture to be saved/.test((document.querySelector('#vpToast')||{}).textContent||''),null,{timeout:6000})
    .catch(()=>{});
  assert.match(await toastText(),/does not allow its picture to be saved/,'and the silent refusal says the same: "'+await toastText()+'"');
  assert.equal(await savedCount(),1,'still nothing saved');
  await p.evaluate(()=>{ HTMLCanvasElement.prototype.toBlob=window.__origToBlob; });
  assert.deepEqual(errors,[]);
  console.log('PASS: the frame at the playhead saves as a named PNG, and a source that refuses says so');
});
