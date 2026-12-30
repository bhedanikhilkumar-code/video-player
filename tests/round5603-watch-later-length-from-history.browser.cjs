const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    const [a,b,c]=['Short lesson','Long lesson','Unknown'].map((title,i)=>({id:'qqqqqqqqq0'+i,title,ts:Date.now()}));
    localStorage.setItem('vp-library.v1',JSON.stringify({hist:[{...a,dur:300},{...b,dur:900}],later:[a,b,c],favs:[],queue:[]}));
  });
  await boot();
  const order=()=>p.locator('#laterList > li[data-vid]').evaluateAll(rows=>rows.map(row=>row.dataset.vid.slice(-1)));
  const next=()=>p.locator('#laterLenBtn').evaluate(e=>e.click());
  assert.deepEqual(await order(),['0','1','2']);
  await next(); assert.deepEqual(await order(),['0'],'the under-ten filter uses a length known from history');
  await next(); assert.deepEqual(await order(),['1']);
  await next(); assert.deepEqual(await order(),[]);
  await next(); assert.deepEqual(await order(),['0','1','2'],'clearing the length filter restores the unmeasured row');
  console.log('PASS Watch later Length uses durations already known in history');
});
