const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot}) => {
  await p.evaluate(() => localStorage.setItem('vp-playlists.v1', JSON.stringify([
    {name:'Winter review', items:[{id:'qqqqqqqqq01', title:'Winter practice'}, {id:'qqqqqqqqq02', title:'Geometry lesson'}]}
  ])));
  await boot();
  const search = p.locator('#libSearch'), list = p.locator('#plList'), line = list.locator('.lib-plhit5562');
  await search.fill('winter geometry');
  assert.deepEqual(await list.locator('.pl-name .lshl5558').allTextContents(), ['Winter']);
  assert.deepEqual(await line.allTextContents(), ['Found in: Geometry lesson']);
  assert.deepEqual(await line.locator('.lshl5558').allTextContents(), ['Geometry']);
  if (process.env.VP_SPLIT_MATCH_SHOT) await line.screenshot({path:process.env.VP_SPLIT_MATCH_SHOT});
  await search.fill('winter review');
  assert.equal(await line.count(), 0, 'the name alone explains this match');
  await search.fill('');
  assert.equal(await list.locator('.lshl5558').count(), 0);
  console.log('PASS playlist search explains terms not found in the playlist name');
});
