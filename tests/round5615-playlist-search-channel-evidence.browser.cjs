const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    const id='qqqqqqqqq01', other='qqqqqqqqq02';
    localStorage.setItem('vp-playlists.v1',JSON.stringify([{name:'Review set',items:[{id,title:'Lesson',ts:Date.now()}]},{name:'Music set',items:[{id:other,title:'Solo',ts:Date.now()}]}]));
    localStorage.setItem('vp-chanmap.v1',JSON.stringify({[id]:'Physics Wallah',[other]:'Music School'}));
  });
  await boot();
  const search=p.locator('#libSearch'), line=p.locator('#plList .lib-plhit5562');
  await search.fill('channel:physics channel:wallah');
  const names=()=>p.locator('#plList > li:visible .pl-name').allTextContents();
  assert.deepEqual(await names(),['Review set']);
  assert.deepEqual(await line.allTextContents(),['Channel: Physics Wallah']);
  assert.deepEqual(await line.locator('.lshl5558').allTextContents(),['Physics','Wallah']);
  if(process.env.VP_CHANNEL_SHOT) await line.screenshot({path:process.env.VP_CHANNEL_SHOT});
  await search.fill('-channel:physics');
  assert.deepEqual(await names(),['Music set']);
  assert.equal(await line.count(),0);
  await search.fill('');
  assert.equal((await names()).length,2);
  assert.equal(await line.count(),0);
  console.log('PASS playlist channel searches show why the result matched');
});
