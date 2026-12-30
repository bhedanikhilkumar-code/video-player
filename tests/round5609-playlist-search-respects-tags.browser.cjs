const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    const mk=(id,title)=>({id,title,ts:Date.now()});
    localStorage.setItem('vp-playlists.v1',JSON.stringify([
      {name:'Practice set',items:[mk('qqqqqqqqq01','Equation review')]},
      {name:'Music set',items:[mk('qqqqqqqqq02','Piano practice')]}
    ]));
    localStorage.setItem('vp-tags.v1',JSON.stringify({qqqqqqqqq01:['exam']}));
  });
  await boot();
  const names=()=>p.locator('#plList > li:visible .pl-name').allTextContents();
  const search=p.locator('#libSearch');
  await search.fill('tag:exam');
  assert.deepEqual(await names(),['Practice set']);
  await search.fill('-tag:exam');
  assert.deepEqual(await names(),['Music set']);
  await search.fill('practice tag:exam');
  assert.deepEqual(await names(),['Practice set']);
  await search.fill('tag:unknown');
  assert.deepEqual(await names(),[]);
  await search.fill('');
  assert.equal((await names()).length,2);
  console.log('PASS playlists honor positive and negative tag filters');
});
