const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p})=>{
  await p.waitForFunction(()=>document.querySelectorAll('#whatsNewList .wnew-item').length>0,null,{timeout:15000});
  const out2=await p.evaluate(async()=>{
    // announce the entry already on top again: nothing visible changes
    const ul=document.getElementById('whatsNewList');
    const name=ul.querySelector('.wnew-name').textContent;
    window.__vpWnew283(name,'#whatsNewList');
    let muts=0;const mo=new MutationObserver(m=>{muts+=m.length});mo.observe(ul,{childList:true});
    const li=ul.firstElementChild;
    for(let i=0;i<5;i++){window.__vpWnew283(name,'#whatsNewList');}
    await new Promise(r=>setTimeout(r,50));mo.disconnect();
    return {muts,same:ul.firstElementChild===li};
  });
  assert.equal(out2.muts,0,'repeat announcements rebuilt the unchanged list '+JSON.stringify(out2));
  assert.ok(out2.same,'list rows were replaced although nothing changed');
  console.log('PASS repeated identical What is new announcements leave the list untouched');
}).catch(e=>{console.error(e);process.exitCode=1});
