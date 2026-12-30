const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],favs:[],later:[],queue:[
    {id:'qqqqqqqqq01', title:'Wave equation recap',dur:45,ts:Date.now()},
    {id:'qqqqqqqqq02', title:'Wave recap equation',dur:45,ts:Date.now()},
    {id:'qqqqqqqqq03', title:'An is:example lesson',dur:900,ts:Date.now()}
  ]})));
  await boot();
  const search=p.locator('#qFilter297');
  const rows=()=>p.locator('#queueList li[data-qi]:visible .lib-open');
  await search.fill('is:short "wave equation"');
  assert.deepEqual((await rows().allTextContents()).map(t=>t.trim()),['Wave equation recap']);
  assert.deepEqual(await rows().locator('.qhl5565').allTextContents(),['Wave equation']);
  if(process.env.VP_QUEUE_PHRASE_SHOT){
    await p.addStyleTag({content:"*{animation:none!important;transition:none!important}"});
    await rows().evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    await rows().screenshot({path:process.env.VP_QUEUE_PHRASE_SHOT});
  }
  await search.fill('is:short wave -"equation recap"');
  assert.deepEqual((await rows().allTextContents()).map(t=>t.trim()),['Wave recap equation']);
  assert.deepEqual(await rows().locator('.qhl5565').allTextContents(),['Wave']);
  await search.fill('is:example');
  assert.deepEqual(await rows().locator('.qhl5565').allTextContents(),['is:example']);
  await search.fill('');
  assert.equal(await rows().count(),3);
  assert.equal(await rows().locator('.qhl5565').count(),0);
  console.log('PASS queue marks use the same positive phrases as the operator filter');
});
