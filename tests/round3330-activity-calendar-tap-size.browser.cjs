const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.setViewportSize({width:390,height:844});
await p.waitForTimeout(300);
await p.evaluate(()=>{const c=document.getElementById('actCalCard');if(c){c.open=true;c.dispatchEvent(new Event('toggle'));}});
await p.waitForTimeout(300);
const read=()=>p.evaluate(()=>{
 const d=[...document.querySelectorAll('#acGrid .ac-d')];
 const r=d.map(x=>x.getBoundingClientRect());
 return {n:d.length,minH:Math.round(Math.min(...r.map(x=>x.height))*10)/10,minW:Math.round(Math.min(...r.map(x=>x.width))*10)/10,
  scrollW:document.documentElement.scrollWidth,innerW:innerWidth};
});
const phone=await read();
assert.ok(phone.n>=28,'the month renders its days ('+phone.n+')');
assert.ok(phone.minH>=44,'every day cell is at least 44px tall on a phone, the size a thumb can hit ('+phone.minH+'px)');
assert.equal(phone.scrollW,phone.innerW,'the bigger cells do not push the page sideways ('+phone.scrollW+' vs '+phone.innerW+')');
await p.setViewportSize({width:1280,height:900});
await p.waitForTimeout(400);
const wide=await read();
assert.ok(wide.minH<44,'the desktop calendar keeps its compact cells ('+wide.minH+'px)');
assert.deepEqual(errors,[]);
console.log('PASS phone day cells are '+phone.minH+'px tall and the desktop stays at '+wide.minH+'px');
});
