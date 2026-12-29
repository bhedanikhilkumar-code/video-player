const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp=await c.newCDPSession(p);
  const drag=async(x,y,dy)=>{
    const before=await p.evaluate(()=>Math.round(scrollY));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let i=1;i<=6;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+dy*i/6}]});await p.waitForTimeout(18);}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.waitForTimeout(350);
    return [before, await p.evaluate(()=>Math.round(scrollY))];
  };
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.addStyleTag({content:'#playerDock.is-mini{animation:none!important}'});
  await p.waitForTimeout(500);
  await p.evaluate(()=>[...document.querySelectorAll('#sleepChips button')].find(b=>/10/.test(b.textContent)).click());
  await p.waitForTimeout(900);
  await p.evaluate(()=>window.scrollTo(0,300));
  await p.waitForTimeout(300);
  const pt=await p.evaluate(()=>{const pl=document.getElementById('sleepPill'),r=pl.getBoundingClientRect();
    for(let y=Math.round(r.top)+2;y<r.bottom;y+=4)for(let x=Math.round(r.left)+2;x<r.right;x+=4){const e=document.elementFromPoint(x,y);if(e&&e.id==='sleepPill')return [x,y];}
    return null;});
  assert.ok(pt,'the running pill has its own surface on screen');
  const pillDrag=await drag(pt[0],pt[1],-80);
  assert.equal(pillDrag[1],pillDrag[0],`a swipe on the pill leaves the page where it was (${pillDrag[0]} -> ${pillDrag[1]})`);
  const pageDrag=await drag(195,320,-80);
  assert.ok(pageDrag[1]>pageDrag[0],`a swipe on the page still scrolls it (${pageDrag[0]} -> ${pageDrag[1]})`);
  await p.evaluate(()=>{window.__plus7500=0;document.getElementById('sleepPillPlus').addEventListener('click',()=>window.__plus7500++);});
  const plus=await p.locator('#sleepPillPlus').boundingBox();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:plus.x+plus.width/2,y:plus.y+plus.height/2}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await p.waitForTimeout(400);
  assert.ok(await p.evaluate(()=>window.__plus7500>=1),'the pill\'s +10 still takes its own touch');
  const off=await p.locator('#sleepPillOff').boundingBox();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:off.x+off.width/2,y:off.y+off.height/2}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(()=>document.getElementById('sleepPill').classList.contains('show')),false,'the pill\'s dismiss still turns the timer off');
  assert.equal(await p.evaluate(()=>document.getElementById('sleepExtend').hidden),true,'the timer itself is off, not just the pill hidden');
  console.log('PASS a swipe on the running sleep pill no longer scrolls the page, and its +10 and dismiss still work');
});
