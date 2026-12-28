const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  const title='İstanbul needle, then Needle.';
  await p.evaluate(t=>localStorage.setItem('vp-library.v1',JSON.stringify({favs:[{title:t,id:'qqqqqqqqq01',ts:Date.now()}],hist:[],later:[],queue:[]})),title);
  await boot();
  const search=p.locator('#libSearch'), row=p.locator('#favList .lib-open'), marks=row.locator('.lshl5558');
  await search.fill('needle');
  assert.deepEqual(await marks.allTextContents(),['needle','Needle']);
  assert.equal((await row.textContent()).trim(),title);
  if(process.env.VP_MAIN_MARK_SHOT){
    await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'});
    await row.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await row.screenshot({path:process.env.VP_MAIN_MARK_SHOT});
  }
  await search.fill('');
  assert.equal(await marks.count(),0);
  console.log('PASS main library search marks the right letters after a lowercase expansion');
});
