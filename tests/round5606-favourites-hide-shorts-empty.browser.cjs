const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],later:[],queue:[],favs:[{id:'qqqqqqqqq01',title:'Saved short',dur:30,ts:Date.now()}]}));
  });
  await boot();
  const list=p.locator('#favList'), toggle=p.locator('#favShortsBtn');
  assert.equal(await list.locator('.lib-open').count(),1);
  await toggle.evaluate(e=>e.click());
  assert.equal(await list.locator('.lib-open').count(),0);
  assert.equal((await list.textContent()).trim(),'Everything here is a short clip. Turn Hide shorts off to see the full list.');
  if(process.env.VP_FAV_EMPTY_SHOT){
    await p.addStyleTag({content:'*{transition:none!important;animation:none!important}'});
    await list.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await list.screenshot({path:process.env.VP_FAV_EMPTY_SHOT});
  }
  await toggle.evaluate(e=>e.click());
  assert.equal(await list.locator('.lib-open').count(),1);
  await toggle.evaluate(e=>e.click());
  await p.locator("#favRatedBtn").evaluate(e=>e.click());
  assert.equal((await list.textContent()).trim(),"No saved videos match these filters: Hide shorts and Only rated. Turn one off to see the full list.");
  console.log('PASS Favourites distinguishes an empty shelf from favourites hidden as shorts');
});
