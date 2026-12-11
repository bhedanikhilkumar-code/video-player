// Round 7600: a loop is a passage, and reviewing it one still at a time means eight presses and eight files.
// The strip chip saves evenly spaced frames across the loop as one PNG, is offered only while a loop is set,
// and if a frame cannot be captured it names that frame and writes nothing instead of saving a strip with a
// hole in it.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7600-lp-save-strip.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes,errors})=>{
  await boot();
  const toastText=()=>p.evaluate(()=>{const t=document.querySelector('#vpToast');return t?t.textContent.trim():'';});
  const savedCount=()=>p.evaluate(()=>window.__saved.length);
  const stripHidden=()=>p.evaluate(()=>{const b=document.querySelector('#lpSaveStrip7600');return b?b.hidden:null;});
  await p.evaluate(()=>{
    window.__saved=[];
    HTMLAnchorElement.prototype.click=function(){ window.__saved.push({download:this.download,href:this.href}); };
  });
  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'A.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(500);
  assert.equal(await stripHidden(),true,'with no loop there is no strip to save: '+await stripHidden());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;});
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=12;});
  await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(400);
  assert.equal(await stripHidden(),false,'a loop offers the strip: '+await stripHidden());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=9;});
  await p.waitForTimeout(300);
  await p.evaluate(()=>document.querySelector('#lpSaveStrip7600').click());
  await p.waitForFunction(()=>window.__saved.length===1,null,{timeout:15000});
  const strip=await p.evaluate(async()=>{
    const s=window.__saved[0];
    const r=await fetch(s.href), buf=await r.arrayBuffer(), u=new Uint8Array(buf);
    const bmp=await createImageBitmap(new Blob([u],{type:'image/png'}));
    return {name:s.download,size:u.length,sig:Array.from(u.slice(0,4)),w:bmp.width,h:bmp.height,at:document.querySelector('#lpVideo').currentTime};
  });
  assert.match(strip.name,/^A-0m05s-0m12s-strip\.png$/,'the strip is named with the loop it covers: '+strip.name);
  assert.deepEqual(strip.sig,[137,80,78,71],'and it is a PNG');
  assert.ok(strip.w>1500,'a strip of frames across the loop, not one frame: '+strip.w+'x'+strip.h);
  assert.ok(strip.h<strip.w/4,'a strip is wide and short: '+strip.w+'x'+strip.h);
  assert.ok(strip.size>8000,'with pictures in it: '+strip.size+' bytes');
  assert.ok(Math.abs(strip.at-9)<0.4,'and the playhead goes back where it was: '+strip.at.toFixed(2));

  // a frame that cannot be captured names itself and nothing is written
  await p.evaluate(()=>{
    window.__draws=0;
    window.__origDraw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(){ window.__draws++; if(window.__draws===3) throw new DOMException('tainted','SecurityError'); return window.__origDraw.apply(this,arguments); };
  });
  await p.evaluate(()=>document.querySelector('#lpSaveStrip7600').click());
  await p.waitForTimeout(6000);
  const failToast=await toastText();
  assert.match(failToast,/Frame 3 of 8 could not be captured/,'it names the frame that failed: "'+failToast+'"');
  assert.match(failToast,/Nothing was saved/,'and says nothing was written: "'+failToast+'"');
  assert.equal(await savedCount(),1,'and no strip is written with a hole in it');
  await p.evaluate(()=>{CanvasRenderingContext2D.prototype.drawImage=window.__origDraw;});
  await p.evaluate(()=>document.querySelector('#lpLoopClear').click());
  await p.waitForTimeout(400);
  assert.equal(await stripHidden(),true,'clearing the loop takes the strip away again: '+await stripHidden());
  assert.deepEqual(errors,[]);
  console.log('PASS: a loop saves as one strip of frames, and a frame that fails is named with nothing written');
});
