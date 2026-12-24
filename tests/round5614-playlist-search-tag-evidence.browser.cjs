const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    const id='qqqqqqqqq01';
    localStorage.setItem('vp-playlists.v1',JSON.stringify([{name:'Review set',items:[{id,title:'Lesson',ts:Date.now()}]}]));
    localStorage.setItem('vp-tags.v1',JSON.stringify({[id]:['Exam prep','Maths','Unrelated']}));
  });
  await boot();
  const search=p.locator('#libSearch'), line=p.locator('#plList .lib-plhit5562');
  await search.fill('tag:exam tag:math');
  assert.deepEqual(await line.allTextContents(),['Tag: Exam prep, Maths']);
  assert.deepEqual(await line.locator('.lshl5558').allTextContents(),['Exam','Math']);
  if(process.env.VP_PL_TAG_SHOT) await line.screenshot({path:process.env.VP_PL_TAG_SHOT});
  await search.fill('tag:exam -tag:math');
  assert.equal(await line.count(),0);
  await search.fill('-tag:sport');
  assert.equal(await line.count(),0);
  await search.fill('has:tag');
  assert.deepEqual(await line.allTextContents(),['Tag: Exam prep, Maths, Unrelated']);
  await search.fill('');
  assert.equal(await line.count(),0);
  console.log('PASS playlist tag evidence names the tags on a matching video');
});
