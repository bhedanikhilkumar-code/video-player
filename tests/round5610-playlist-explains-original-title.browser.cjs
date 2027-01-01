const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    const id='qqqqqqqqq01';
    localStorage.setItem('vp-playlists.v1',JSON.stringify([{name:'Exam set',items:[{id,title:'Wave equations',ts:Date.now()}]}]));
    const key='vp-prefs.v1'; const prefs=JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key,JSON.stringify({...prefs,customNames480:{[id]:'Lecture 3'}}));
  });
  await boot();
  const search=p.locator('#libSearch'), line=p.locator('#plList .lib-plhit5562');
  for(const [query,text,mark] of [['equations','Wave equations','equations'],['lecture','Lecture 3','Lecture'],['qq01','qqqqqqqqq01','qq01']]){
    await search.fill(query);
    assert.equal(await line.textContent(),'Found in: '+text);
    assert.deepEqual(await line.locator('.lshl5558').allTextContents(),[mark]);
  }
  if(process.env.VP_PL_ID_SHOT){
    await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'});
    await line.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
    await line.screenshot({path:process.env.VP_PL_ID_SHOT});
  }
  await search.fill('');
  assert.equal(await line.count(),0);
  console.log('PASS playlists show the title, nickname or ID that actually matched');
});
