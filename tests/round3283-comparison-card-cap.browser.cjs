const assert=require('node:assert/strict'),wave=require('./round555-wav.test.cjs');
require('./round538-harness.cjs')(async({p,errors})=>{
 await p.setViewportSize({width:390,height:1900});
 await p.locator('#lpFile').setInputFiles({name:'PRIVATE REFERENCE.wav',mimeType:'audio/wav',buffer:wave({frames:4})});
 await p.waitForFunction(()=>Number.isFinite(lpVideo.duration));
 await p.locator('#wavSamples555 summary').click();
 await p.locator('#wsScan555').click();
 await p.waitForFunction(()=>__vpWavSamples555().result);
 await p.locator('#wsReferenceKeep779').click();
 const b=wave({bits:32,float:true,frames:8,values:[[-.25,.25],[0]]});b.writeUInt32LE(16000,24);b.writeUInt32LE(16000*2*4,28);
 await p.locator('#lpFile').setInputFiles({name:'PRIVATE CURRENT.wav',mimeType:'audio/wav',buffer:b});
 await p.locator('#wsScan555').click();
 await p.waitForFunction(()=>__vpWavSamples555().result?.frames===8);
 // Font metrics differ across devices and translations (the CI runner's fallback
 // fonts grew this card past the viewport in Hindi). Simulate tall content:
 // the comparison card must cap its height and scroll internally instead of
 // growing past the viewport.
 await p.evaluate(()=>{const d=document.createElement('div');d.style.height='1200px';document.getElementById('wsComparison779').appendChild(d);});
 const st=await p.locator('#wsComparison779').evaluate(e=>{const r=e.getBoundingClientRect();return {height:r.height,ih:innerHeight,overflow:getComputedStyle(e).overflowY,scrollable:e.scrollHeight>e.clientHeight};});
 assert.ok(st.height<st.ih,'comparison card must stay shorter than the viewport when translations render tall: '+JSON.stringify(st));
 assert.equal(st.overflow,'auto','card must scroll internally when capped: '+JSON.stringify(st));
 assert.equal(st.scrollable,true,'capped card must actually have scrollable overflow here: '+JSON.stringify(st));
 for(const id of ['wsReferenceKeep779','wsReferenceClear779','wsCompareToggle779']){
   const r=await p.locator('#'+id).evaluate(e=>e.getBoundingClientRect());
   assert.ok(r.width>0,'control still reachable: '+id);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS comparison card caps at viewport height with internal scroll under inflated font metrics');
}).catch(e=>{console.error(e);process.exitCode=1;});
