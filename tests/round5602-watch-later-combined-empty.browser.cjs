const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    const short={id:'qqqqqqqqq01',title:'Unwatched clip',dur:40,ts:Date.now()};
    const long={id:'qqqqqqqqq02',title:'Finished lesson',dur:900,ts:Date.now()};
    localStorage.setItem('vp-library.v1',JSON.stringify({hist:[{...long,done:true}],favs:[],later:[short,long],queue:[]}));
    localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true,laterHideShorts330:true,laterUnwatched:true}));
  });
  await boot();
  const list=p.locator('#laterList');
  assert.equal(await list.locator('.lib-open').count(),0);
  assert.equal((await list.textContent()).trim(),'No saved videos match these filters: Only unwatched and Hide shorts. Turn one off to see the full list.');
  if(process.env.VP_EMPTY_SHOT){
    await p.evaluate(()=>{if(document.getElementById("library").classList.contains("sec-collapsed"))document.querySelector("#library .sec-toggle").click();});
    await p.addStyleTag({content:"*{animation:none!important;transition:none!important}"});
    await list.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    await list.screenshot({path:process.env.VP_EMPTY_SHOT});
  }
  await p.locator('#laterShortsBtn330').evaluate(e=>e.click());
  assert.equal(await list.locator('.lib-open').count(),1);
  assert.match(await list.textContent(),/Unwatched clip/);
  console.log('PASS Watch later names an empty result from combined filters without blaming one');
});
