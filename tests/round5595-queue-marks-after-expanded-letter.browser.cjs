const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot}) => {
  const title='İstanbul needle, then Needle.';
  await p.evaluate(t => localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],favs:[],later:[],queue:[{id:'qqqqqqqqq01',title:t,ts:Date.now(),dur:300}]})),title);
  await boot();
  const row=p.locator('#queueList li[data-qi="0"] .lib-open'), marks=row.locator('.qhl5565');
  const search=p.locator('#qFilter297');
  await search.fill('needle');
  assert.deepEqual(await marks.allTextContents(),['needle','Needle']);
  assert.equal((await row.textContent()).trim(),title);
  await search.fill('');
  assert.equal(await marks.count(),0);
  assert.equal((await row.textContent()).trim(),title);
  console.log('PASS queue highlights stay aligned after Unicode case expansion');
}).catch(e=>{console.error(e);process.exitCode=1;});
