const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    const long={id:'qqqqqqqqq01',title:'Long lesson',dur:900,ts:Date.now()};
    localStorage.setItem('vp-library.v1',JSON.stringify({hist:[long],later:[long],favs:[long],queue:[]}));
    for(const key of ['vp-favlen.v1','vp-histlen.v1','vp-laterlen.v1'])localStorage.setItem(key,'u10');
  });
  await boot();
  for(const [selector,list] of [['#favLenBtn304','#favList'],['#histLenBtn304','#histList'],['#laterLenBtn','#laterList']]){
    const button=p.locator(selector), rows=p.locator(`${list} .lib-open`);
    assert.equal(await rows.count(),0);
    if(process.env.VP_FILTER_SHOT && selector==="#laterLenBtn"){
      await p.evaluate(()=>{if(document.getElementById("library").classList.contains("sec-collapsed"))document.querySelector("#library .sec-toggle").click();});
      await p.addStyleTag({content:"*{animation:none!important;transition:none!important}"});
      await button.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
      await button.screenshot({path:process.env.VP_FILTER_SHOT});
    }
    assert.equal(await button.evaluate(e=>e.hidden),false,`${selector}: active filter can still be cleared`);
    for(let i=0;i<3;i++)await button.evaluate(e=>e.click());
    assert.equal(await rows.count(),1);
    assert.equal(await button.evaluate(e=>e.hidden),true,`${selector}: idle single-item control stays hidden`);
  }
  console.log('PASS a saved active length filter remains reachable for a single-item list');
});
