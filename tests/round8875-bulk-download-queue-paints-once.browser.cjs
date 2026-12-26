// Keep the first request pending while counting how often one Queue links click rebuilds the list.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,boot})=>{
 await p.route('https://vp-downloader.onrender.com/**',()=>new Promise(()=>{}));
 await boot();
 if(await p.locator('#dl').evaluate(el=>el.classList.contains('sec-collapsed')))await p.locator('#dl .sec-toggle').click();
 const queue=async(from,to)=>{
  await p.locator('#dlUrl').fill(Array.from({length:to-from+1},(_,i)=>`https://host-${from+i}.example/clip.mp4`).join(' '));
  return p.evaluate(()=>{
   const q=document.getElementById('dlQ'), prop=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
   let paints=0;Object.defineProperty(q,'innerHTML',{configurable:true,get(){return prop.get.call(this);},set(v){paints++;return prop.set.call(this,v);}});
   try{document.getElementById('dlQAllBtn').click();return paints;}finally{delete q.innerHTML;}
  });
 };
 assert.equal(await queue(1,10),1,'starting a bulk queue builds the list once');
 assert.equal(await queue(11,20),1,'adding to a running queue builds it once');
 const rows=await p.locator('#dlQ .l').allTextContents();
 assert.deepEqual(rows,Array.from({length:20},(_,i)=>`Video - host-${i+1}.example`));
 const status=await p.locator('#dlQ .st').allTextContents();
 assert.equal(status[0],'Downloading 0%');assert.ok(status.slice(1).every(s=>s==='Waiting'));
 console.log('PASS bulk enqueue renders once, in order, whether the first download starts or is already running');
}).catch(e=>{console.error(e);process.exitCode=1;});
