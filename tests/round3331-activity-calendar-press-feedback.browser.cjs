const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.setViewportSize({width:390,height:844});
await p.waitForTimeout(300);
await p.evaluate(()=>{const c=document.getElementById('actCalCard');if(c){c.open=true;c.dispatchEvent(new Event('toggle'));}});
await p.waitForTimeout(300);
const scale=()=>p.evaluate(()=>{
 const d=document.querySelector('#acGrid .ac-d');
 if(!d)return null;
 const m=getComputedStyle(d).transform;
 if(!m||m==='none')return 1;
 const n=m.match(/matrix\(([-0-9.]+)/);
 return n?Math.round(parseFloat(n[1])*1000)/1000:1;
});
const cell=p.locator('#acGrid .ac-d').first();
await cell.waitFor();
// The card carries content-visibility:auto, so its contents are skipped until they come on screen and
// the layout shifts by thousands of pixels when they do. One scroll and one measurement lands on a
// position the page has already left behind, and the press then falls on empty space: the cell never
// enters :active and a correct app reads as a dead cell. Scroll, wait, measure, and repeat until the
// position holds still inside the viewport.
const settle=async()=>{
  let last=null;
  for(let i=0;i<10;i++){
    await cell.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(300);
    const b=await cell.boundingBox();
    const vh=p.viewportSize().height;
    if(b&&b.y>40&&b.y+b.height<vh-40&&last!==null&&Math.abs(b.y-last)<2) return b;
    last=b?b.y:null;
  }
  return await cell.boundingBox();
};
const box=await settle();
assert.ok(box&&box.width>0,'the month grid renders a day cell');
assert.equal(await scale(),1,'a resting day cell is not scaled');
const press=async()=>{await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.waitForTimeout(150);const s=await scale();await p.mouse.move(2,2);await p.mouse.up();return s;};
const pressed=await press();
assert.ok(pressed<0.99,'pressing a day cell presses it in like every other button in the app ('+pressed+')');
assert.ok(pressed>=0.9,'the press-in stays subtle, no cartoon bounce ('+pressed+')');
await p.evaluate(()=>document.documentElement.classList.add('calm-motion'));
await p.waitForTimeout(100);
const calm=await press();
assert.equal(calm,1,'with calm motion on the day cell stays still under a press ('+calm+')');
await p.evaluate(()=>document.documentElement.classList.remove('calm-motion'));
assert.deepEqual(errors,[]);
console.log('PASS a pressed day cell scales to '+pressed+' and stays still under calm motion');
});
