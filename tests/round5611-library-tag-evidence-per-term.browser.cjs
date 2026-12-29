const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    const id='qqqqqqqqq01';
    localStorage.setItem('vp-library.v1',JSON.stringify({favs:[{id,title:'Review lesson',ts:Date.now()}],hist:[],later:[],queue:[]}));
    localStorage.setItem('vp-tags.v1',JSON.stringify({[id]:['Exam prep','Maths','Unrelated']}));
  });
  await boot();
  const search=p.locator('#libSearch'), line=p.locator('#favList .lib-taghit5560');
  await search.fill('tag:exam tag:math');
  assert.deepEqual(await line.allTextContents(),['Tag: Exam prep, Maths']);
  assert.deepEqual(await line.locator('.lshl5558').allTextContents(),['Exam','Math']);
  if(process.env.VP_TAG_SHOT){
    await p.addStyleTag({content:'*{animation:none!important;transition:none!important}'});
    await line.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await line.screenshot({path:process.env.VP_TAG_SHOT});
  }
  await search.fill('-tag:sport');
  assert.equal(await p.locator('#favList .lib-open:visible').count(),1);
  assert.equal(await line.count(),0,'an exclusion should not display unrelated tags');
  await search.fill('has:tag -tag:sport');
  assert.equal(await line.textContent(),'Tag: Exam prep, Maths, Unrelated');
  await search.fill('');
  assert.equal(await line.count(),0);
  console.log('PASS tag evidence displays each matching tag, not unrelated tags');
});
