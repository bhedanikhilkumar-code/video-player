const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const read=()=>p.evaluate(()=>{
 const pins=[...document.querySelectorAll('#vpPalList .vp-pal-pin')];
 const rows=[...document.querySelectorAll('#vpPalList .vp-pal-item')];
 return {n:pins.length,
  minW:Math.round(Math.min(...pins.map(x=>x.getBoundingClientRect().width))*10)/10,
  minH:Math.round(Math.min(...pins.map(x=>x.getBoundingClientRect().height))*10)/10,
  maxRowH:Math.round(Math.max(...rows.map(x=>x.getBoundingClientRect().height))*10)/10};
});
for(const [w,h,tag] of [[390,844,'phone'],[1280,900,'desktop']]){
 await p.setViewportSize({width:w,height:h});
 await p.waitForTimeout(250);
 await p.keyboard.press('Control+k');
 await p.waitForSelector('#vpPal[open]');
 await p.waitForTimeout(550);
 const r=await read();
 assert.ok(r.n>=3,'the palette lists rows with a pin on each ('+r.n+')');
 assert.ok(r.minW>=24,'on the '+tag+' every pin is at least 24px wide ('+r.minW+'px)');
 assert.ok(r.minH>=24,'on the '+tag+' every pin is at least 24px tall ('+r.minH+'px)');
 assert.ok(r.maxRowH<=72,'the taller pins do not blow up the rows ('+r.maxRowH+'px; a wrapped row already measured 65px before this change)');
 await p.keyboard.press('Escape');
 await p.waitForTimeout(200);
}
assert.deepEqual(errors,[]);
console.log('PASS the palette pins are proper 24px targets on phone and desktop');
});
