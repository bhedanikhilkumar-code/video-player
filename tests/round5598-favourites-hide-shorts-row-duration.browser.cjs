const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>localStorage.setItem('vp-library.v1',JSON.stringify({hist:[],later:[],queue:[],favs:[
    {id:'qqqqqqqqq01',title:'Forty-second clip',dur:40,ts:Date.now()},
    {id:'qqqqqqqqq02',title:'One-minute clip',dur:60,ts:Date.now()},
    {id:'qqqqqqqqq03',title:'Full lesson',dur:900,ts:Date.now()},
    {id:'qqqqqqqqq04',title:'Length unknown',ts:Date.now()}
  ]})));
  await boot();
  const rows=()=>p.locator('#favList > li .lib-open').allTextContents();
  const toggle=()=>p.locator('#favShortsBtn').evaluate(e=>e.click());
  assert.equal((await rows()).length,4);
  await toggle();
  assert.deepEqual((await rows()).map(s=>s.trim()),['Full lesson','Length unknown']);
  await toggle();
  assert.equal((await rows()).length,4);
  console.log('PASS favourites Hide shorts reads each saved row’s duration');
});
