const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],later:[],queue:[],favs:[{id:'qqqqqqqqq01',title:'Saved short',dur:30,ts:Date.now()}]})));
  await boot();
  const click=sel=>p.locator(sel).evaluate(e=>e.click());
  await click('#favShortsBtn');
  const expected=(await p.locator('#favList').textContent()).trim();
  assert.match(expected,/Turn Hide shorts off/);
  await click('#favGroupBtn324');
  const group=p.locator('#favGroup324');
  assert.equal((await group.textContent()).trim(),expected);
  await click('#favRatedBtn');
  assert.equal((await group.textContent()).trim(),'No saved videos match these filters.');
  await click('#favRatedBtn');
  await click('#favShortsBtn');
  assert.match(await group.textContent(),/Saved short/);
  console.log('PASS grouped Favourites uses the plain list’s filtered empty state');
});
