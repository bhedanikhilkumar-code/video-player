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
  const bgPoint=()=>p.evaluate(()=>{
    const d=document.getElementById('playerDock').getBoundingClientRect();
    for(let y=Math.round(d.top)+2;y<d.bottom;y+=6)for(let x=Math.round(d.left)+2;x<d.right;x+=6){
      const e=document.elementFromPoint(x,y);
      if(e&&e.id==='playerDock') return [x,y];
    }
    return null;
  });
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.addStyleTag({content:'#playerDock.is-mini{animation:none!important}'});
  await p.waitForTimeout(400);
  await p.evaluate(()=>window.scrollTo(0,200));
  await p.waitForTimeout(300);
  const pt=await bgPoint();
  assert.ok(pt, 'the dock has its own background on screen');
  const dockDrag=await drag(pt[0],pt[1],-90);
  assert.equal(dockDrag[1],dockDrag[0],`a swipe on the dock's own surface leaves the page where it was (${dockDrag[0]} -> ${dockDrag[1]})`);
  // the page itself still scrolls when the finger starts on the page
  const pageDrag=await drag(195,300,-90);
  assert.ok(pageDrag[1]>pageDrag[0],`a swipe on the page still scrolls it (${pageDrag[0]} -> ${pageDrag[1]})`);
  // the control row still scrolls under a finger, and a chip still answers a tap
  const t0=await p.evaluate(()=>Math.round(document.getElementById('miniTools').scrollTop));
  const chip=await p.locator('#miniMute').boundingBox();
  await drag(chip.x+chip.width/2,chip.y+chip.height/2,-60);
  const t1=await p.evaluate(()=>Math.round(document.getElementById('miniTools').scrollTop));
  assert.ok(t1>t0,`the control row still scrolls under a finger (${t0} -> ${t1})`);
  await p.evaluate(()=>{window.__tap3397=0;document.getElementById('miniPlay').addEventListener('click',()=>window.__tap3397++);});
  const play=await p.locator('#miniPlay').boundingBox();
  const px=play.x+play.width/2, py=play.y+play.height/2;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:px,y:py}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await p.waitForTimeout(400);
  assert.ok(await p.evaluate(()=>window.__tap3397>=1),'a dock chip still takes its own touch');
  console.log('PASS a swipe on the dock\'s own surface no longer scrolls the page behind it, and the page, the control row and the chips still work');
});
