const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    const hist=['Short clip','Full lesson','Unmeasured','One minute'].map((title,i)=>({id:'qqqqqqqqq0'+i,title,ts:Date.now()}));
    const favs=[{...hist[0],dur:40},{...hist[1],dur:900},{...hist[3],dur:60}];
    localStorage.setItem('vp-library.v1',JSON.stringify({hist,favs,later:[],queue:[]}));
  });
  await boot();
  const order=()=>p.locator('#histList > li[data-vid]').evaluateAll(rows=>rows.map(row=>row.dataset.vid.slice(-1)));
  const toggle=()=>p.locator('#histShortsBtn').evaluate(e=>e.click());
  assert.deepEqual(await order(),['0','1','2','3']);
  await toggle();
  assert.deepEqual(await order(),['1','2'],'hide shorts with a known saved duration, but keep unknowns');
  await toggle();
  assert.deepEqual(await order(),['0','1','2','3']);
  console.log('PASS history Hide shorts uses known durations without hiding unknown lengths');
});
