const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p}) => {
  const question='İstanbul needle, then Needle.';
  await p.evaluate(q => {
    const key='vp-recall.v1';
    localStorage.setItem(key,JSON.stringify([{key:'unicode',q,a:'A useful study answer.'}]));
    window.dispatchEvent(new StorageEvent('storage',{key}));
    for(let node=document.getElementById('recallCard261');node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;
  },question);
  const search=p.locator('#rcSearch261'),heading=p.locator('#rcList261 strong'), marks=heading.locator('.lshl5558');
  const filter=val=>search.evaluate((input,v)=>{input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));},val);
  await filter('needle');
  assert.deepEqual(await marks.allTextContents(),['needle','Needle']);
  assert.equal(await heading.textContent(),question);
  if(process.env.VP_UNICODE_SHOT){
    await p.addStyleTag({content:"*{animation:none!important;transition:none!important}"});
    await heading.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    await heading.screenshot({path:process.env.VP_UNICODE_SHOT});
  }
  await filter('istanbul');
  assert.equal(await heading.count(),0,'matching rules did not change');
  await filter('i');
  assert.deepEqual(await marks.allTextContents(),['İ']);
  assert.equal(await heading.textContent(),question);
  console.log('PASS search highlights stay aligned after Unicode case expansion');
}).catch(e=>{console.error(e);process.exitCode=1;});
