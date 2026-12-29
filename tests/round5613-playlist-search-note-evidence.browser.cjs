const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    const id='qqqqqqqqq01';
    localStorage.setItem('vp-playlists.v1',JSON.stringify([{name:'Review set',items:[{id,title:'Lesson',ts:Date.now()}]}]));
    localStorage.setItem('vp-notes.v1',JSON.stringify({[id]:'Remember the zebra example'}));
  });
  await boot();
  const search=p.locator('#libSearch'), notes=p.locator('#libNotesBtn');
  const row=p.locator('#plList > li[data-playlist-index]'), line=row.locator('.lib-plhit5562');
  await search.fill('zebra');
  assert.equal(await row.isVisible(),false);
  await notes.click();
  assert.equal(await row.isVisible(),true);
  assert.deepEqual(await line.allTextContents(),['Note: Remember the zebra example']);
  assert.deepEqual(await line.locator('.lshl5558').allTextContents(),['zebra']);
  if(process.env.VP_NOTE_SHOT){
    await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'});
    await line.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await line.screenshot({path:process.env.VP_NOTE_SHOT});
  }
  await notes.click();
  assert.equal(await line.count(),0);
  assert.equal(await row.isVisible(),false);
  console.log('PASS playlist results explain note-only matches only with Include notes on');
});
