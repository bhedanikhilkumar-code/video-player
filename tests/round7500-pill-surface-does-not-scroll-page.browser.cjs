const assert = require('node:assert/strict');
// w31 test-only repair (press asserted): w31SleepPress7500TODAY
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp=await c.newCDPSession(p);
  /* Round 7500 (w31, test-only repair): both readings were taken on a fixed clock - 300 ms after scrollTo and 350 ms after
     the swipe - while the page scrolls smoothly. A reading taken mid-animation is not a reading of where the swipe left the
     page: measured on the gate, one pass read "300 -> 365" from a drag the product did not scroll, and three passes on the
     same page each read 300 -> 300. The scroll position is settled first now: two equal readings 100 ms apart, or the last
     one after 1.5 s. */
  const settle=async()=>{
    let last=null;
    for(let t=0;t<1500;t+=100){
      const now=await p.evaluate(()=>Math.round(scrollY));
      if(now===last) return now;
      last=now; await p.waitForTimeout(100);
    }
    return await p.evaluate(()=>Math.round(scrollY));
  };
  const drag=async(x,y,dy)=>{
    const before=await settle();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let i=1;i<=6;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+dy*i/6}]});await p.waitForTimeout(18);}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    return [before, await settle()];
  };
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.addStyleTag({content:'#playerDock.is-mini{animation:none!important}'});
  await p.waitForTimeout(500);
  /* Round 7500 (w31, test-only repair): the sleep-chip press was an unguarded find().click() - a missing chip threw a
     TypeError out of the evaluate and the guard died on its own error. The press is asserted and the pill is polled for
     instead of a fixed 900 ms sleep. */
  const sleepPress=await p.evaluate(()=>{const b=[...document.querySelectorAll('#sleepChips button')].find(b=>/10/.test(b.textContent));if(!b)return 'no 10-minute sleep chip';b.click();return 'pressed';});
  assert.equal(sleepPress,'pressed','the 10-minute sleep chip was pressed: '+sleepPress);
  await p.waitForFunction(()=>document.getElementById('sleepPill').classList.contains('show'),null,{timeout:10000});
  await p.waitForTimeout(300);
  await p.evaluate(()=>window.scrollTo(0,300));
  await settle();
  /* Round 7500 (w31, test-only repair): the drag point was measured once, long before the swipe, and the swipe then trusted it.
     On a loaded box the touch landed on the page instead - the page scrolled by exactly the drag distance (65 px, "300 -> 365")
     and the guard read that as the pill letting the page through. The point is re-measured right before the drag, asserted to
     be on the pill, and the pill itself proves it took the touch: a touchstart listener armed for this one drag. A touch that
     reaches the page is the defect this guard exists for, so it fails here instead of being retried away. */
  const aim=()=>p.evaluate(()=>{const pl=document.getElementById('sleepPill');
    if(!pl) return {err:'no pill'};
    const r=pl.getBoundingClientRect();
    for(let y=Math.round(r.top)+2;y<r.bottom;y+=4)for(let x=Math.round(r.left)+2;x<r.right;x+=4){
      const e=document.elementFromPoint(x,y);
      if(e&&(e.id==='sleepPill'||(e.closest&&e.closest('#sleepPill')===pl))) return {x,y,top:Math.round(r.top),bottom:Math.round(r.bottom)};
    }
    return {err:'no point on the pill',top:Math.round(r.top),bottom:Math.round(r.bottom)};});
  /* the pill lifts itself when the dock's note clears, so a point measured while it is still moving is a point over whatever
     was under it a moment later - measured: the touch landed on #plBtn, the mini dock's play button. The pill's rect is waited
     for (two equal readings 100 ms apart) before the point is measured. */
  const stablePill=async()=>{let last=null;
    for(let t=0;t<2500;t+=100){const r=await p.evaluate(()=>{const pl=document.getElementById('sleepPill');if(!pl)return null;
      const b=pl.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.right),Math.round(b.bottom)].join(',');});
      if(r&&r===last) return r; last=r; await p.waitForTimeout(100);}
    return last;};
  await stablePill();
  let pt=await aim();
  assert.ok(!pt.err,'the running pill has its own surface on screen: '+JSON.stringify(pt));
  /* the listener sits on the document and records what the touch actually landed on: a listener on the pill itself is lost
     the moment the app repaints the pill, which is why this proof has to be about the target, not about one element. */
  await p.evaluate(()=>{window.__pillTouch7500=null;
    document.addEventListener('touchstart',(e)=>{const t=e.target;window.__pillTouch7500={inside:!!(t&&t.closest&&t.closest('#sleepPill')),id:(t&&t.id)||'',tag:(t&&t.tagName)||''};},{capture:true,passive:true});});
  await settle();
  await stablePill();
  pt=await aim();   // the point is measured again once the page and the pill have both stopped moving
  assert.ok(!pt.err,'the running pill still has its own surface right before the swipe: '+JSON.stringify(pt));
  const pillDrag=await drag(pt.x,pt.y,-80);
  const landed=await p.evaluate(()=>window.__pillTouch7500);
  assert.ok(landed&&landed.inside,'the swipe started on the pill itself, not on the page: '+JSON.stringify(landed));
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
