// Remove should leave the same visible rows and focus with one queue render.
const assert = require('node:assert/strict');
const wav = require('./round555-wav.test.cjs');
require('./round538-harness.cjs')(async ({p})=>{
 const names=Array.from({length:100},(_,i)=>`clip-${i}.wav`);
 await p.evaluate(({names,b64})=>{const dt=new DataTransfer(),f=document.getElementById('lpFile'),bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
   for(const name of names)dt.items.add(new File([bytes],name,{type:'audio/wav',lastModified:20}));
   f.files=dt.files;f.dispatchEvent(new Event('change',{bubbles:true}));},{names,b64:Buffer.from(wav({frames:8000})).toString('base64')});
 await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
 assert.equal(await p.locator('#lpQueue .file-name').count(),100);
 const r=await p.evaluate(()=>{
   const q=document.getElementById('lpQueue');const prop=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');let paints=0;
   Object.defineProperty(q,'textContent',{configurable:true,get(){return prop.get.call(this);},set(v){paints++;return prop.set.call(this,v);}});
   const remove=q.querySelector('[data-file-remove="50"]');remove.focus();
   try{remove.click();}finally{delete q.textContent;}
   return {paints,names:[...q.querySelectorAll('.file-name')].map(x=>x.textContent),
     focus:document.activeElement.querySelector('.file-name')?.textContent,
     active:q.querySelector('[aria-current=true] .file-name')?.textContent,
     line:document.getElementById('lpSessionMsg').textContent,total:document.getElementById('lpTotalLine').textContent};
 });
 names.splice(50,1);
 assert.deepEqual(r.names,names);
 assert.equal(r.focus,'clip-51.wav');assert.equal(r.active,'clip-0.wav');
 assert.match(r.line,/File 1 of 99: clip-0\.wav/);assert.match(r.total,/across 99 files/);
 assert.equal(r.paints,1,'Remove must rebuild the list only once');
 console.log('PASS one queue render preserves the rows, focus, active file, count and size');
}).catch(e=>{console.error(e);process.exitCode=1;});
