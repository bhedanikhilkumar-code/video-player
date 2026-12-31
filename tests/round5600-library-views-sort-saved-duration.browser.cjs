const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    localStorage.setItem('vp-latersort.v1','short');
    localStorage.setItem('vp-histsort.v1','short');
    const rows=[
      {id:'qqqqqqqqq01',title:'Unknown',ts:Date.now()},
      {id:'qqqqqqqqq02',title:'Long',dur:900,ts:Date.now()},
      {id:'qqqqqqqqq03',title:'Short',dur:40,ts:Date.now()}
    ];
    localStorage.setItem('vp-library.v1',JSON.stringify({hist:rows,later:rows.map(x=>({...x,id:'lllllllll'+x.id.slice(-2)})),queue:[],favs:[]}));
  });
  await boot();
  for(const [list,sort] of [['laterList','lhLaterSortBtn'],['histList','lhHistSortBtn']]){
    const order=()=>p.locator(`#${list} > li[data-vid]`).evaluateAll(rows=>rows.map(row=>row.dataset.vid.slice(-2)));
    assert.deepEqual(await order(),['03','02','01'],`${list}: shortest first, unknown last`);
    await p.locator(`#${sort}`).evaluate(e=>e.click());
    assert.deepEqual(await order(),['02','03','01'],`${list}: longest first, unknown last`);
  }
  console.log('PASS Watch later and history sort by saved lengths in both directions');
});
