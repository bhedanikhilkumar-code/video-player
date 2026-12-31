const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p})=>{
  await p.waitForFunction(()=>document.querySelectorAll('#whatsNewList .wnew-item').length>0,null,{timeout:15000});
  const out2=await p.evaluate(async()=>{
    // announce the entry already on top again: nothing visible changes
    const ul=document.getElementById('whatsNewList');
    // The row remembers the name and the jump target it was announced with ("name>sel").
    // Re-announce with both: a different target is a different entry and rebuilds the row.
    const key=ul.firstElementChild.getAttribute('data-wk5546')||'';
    const cut=key.indexOf('>');
    const name=cut>0?key.slice(0,cut):ul.querySelector('.wnew-name').textContent;
    const sel=cut>0?key.slice(cut+1):'#whatsNewList';
    window.__vpWnew283(name,sel);
    let muts=0;const mo=new MutationObserver(m=>{muts+=m.length});mo.observe(ul,{childList:true});
    const li=ul.firstElementChild;
    for(let i=0;i<5;i++){window.__vpWnew283(name,sel);}
    await new Promise(r=>setTimeout(r,50));mo.disconnect();
    return {muts,same:ul.firstElementChild===li};
  });
  assert.equal(out2.muts,0,'repeat announcements rebuilt the unchanged list '+JSON.stringify(out2));
  assert.ok(out2.same,'list rows were replaced although nothing changed');
  console.log('PASS repeated identical What is new announcements leave the list untouched');
}).catch(e=>{console.error(e);process.exitCode=1});
