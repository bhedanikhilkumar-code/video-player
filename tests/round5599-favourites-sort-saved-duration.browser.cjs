const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    localStorage.setItem('vp-favsort.v1','short');
    localStorage.setItem('vp-library.v1',JSON.stringify({hist:[{id:'qqqqqqqqq03',title:'Middle lesson',dur:120,ts:Date.now()}],later:[],queue:[],favs:[
      {id:'qqqqqqqqq01',title:'A unmeasured lesson',ts:Date.now()},
      {id:'qqqqqqqqq02',title:'B longest lesson',dur:900,ts:Date.now()},
      {id:'qqqqqqqqq03',title:'Middle lesson',ts:Date.now()},
      {id:'qqqqqqqqq04',title:'Z shortest lesson',dur:40,ts:Date.now()}
    ]}));
  });
  await boot();
  const order=async()=> (await p.locator('#favList > li .lib-open').allTextContents()).map(t=>t.trim().replace(/Length 2:00$/,''));
  assert.deepEqual(await order(),['Z shortest lesson','Middle lesson','B longest lesson','A unmeasured lesson']);
  await p.locator('#favSortBtn').evaluate(e=>e.click());
  assert.deepEqual(await order(),['B longest lesson','Middle lesson','Z shortest lesson','A unmeasured lesson']);
  console.log('PASS favourites sort finds saved and history durations, with unknown lengths last');
});
