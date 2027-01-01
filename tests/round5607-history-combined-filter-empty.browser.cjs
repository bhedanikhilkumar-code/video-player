const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    const hist=[{id:'qqqqqqqqq01',title:'Unfinished short',dur:40,ts:Date.now()},
      {id:'qqqqqqqqq02',title:'Finished long lesson',dur:900,done:true,ts:Date.now()}];
    localStorage.setItem('vp-library.v1',JSON.stringify({hist,later:[],queue:[],favs:[]}));
    localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true,histUnwatched:true,histHideShorts:true}));
  });
  await boot();
  const list=p.locator('#histList');
  const message='No saved videos match these filters: Only unwatched and Hide shorts. Turn one off to see the full list.';
  assert.equal(await list.locator('.lib-open').count(),0);
  assert.equal((await list.textContent()).trim(),message);
  await p.locator('#histGroupBtn327').evaluate(e=>e.click());
  assert.equal((await p.locator('#histGroup327').textContent()).trim(),message);
  if(process.env.VP_HISTORY_EMPTY_SHOT){
    await p.addStyleTag({content:"*{animation:none!important;transition:none!important}"});
    const box=p.locator("#histGroup327");
    await box.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    await box.screenshot({path:process.env.VP_HISTORY_EMPTY_SHOT});
  }
  await p.locator('#histGroupBtn327').evaluate(e=>e.click());
  await p.locator('#histShortsBtn').evaluate(e=>e.click());
  assert.equal(await list.locator('.lib-open').count(),1);
  assert.match(await list.textContent(),/Unfinished short/);
  console.log('PASS history explains the combined empty state in both list views');
});
