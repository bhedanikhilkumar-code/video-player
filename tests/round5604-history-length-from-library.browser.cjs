const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.evaluate(()=>{
    const [a,b,c]=['Short lesson','Long lesson','Unknown'].map((title,i)=>({id:'qqqqqqqqq0'+i,title,ts:Date.now()}));
    localStorage.setItem('vp-library.v1',JSON.stringify({hist:[a,b,c],later:[{...a,dur:300},{...b,dur:900}],favs:[],queue:[]}));
  });
  await boot();
  const order=()=>p.locator('#histList > li[data-vid]').evaluateAll(rows=>rows.map(row=>row.dataset.vid.slice(-1)));
  const next=()=>p.locator('#histLenBtn304').evaluate(e=>e.click());
  assert.deepEqual(await order(),['0','1','2']);
  await next(); assert.deepEqual(await order(),['0','2'],'hide the known long lesson without hiding the unknown');
  await next(); assert.deepEqual(await order(),['1','2']);
  await next(); assert.deepEqual(await order(),['2']);
  await next(); assert.deepEqual(await order(),['0','1','2']);
  console.log('PASS history Length uses durations already known elsewhere in the library');
});
