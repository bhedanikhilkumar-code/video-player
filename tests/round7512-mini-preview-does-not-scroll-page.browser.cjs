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
  const tap=async(x,y)=>{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.waitForTimeout(250);
  };
  const pointIn=async(sel)=>p.evaluate((sel)=>{
    const n=document.querySelector(sel); if(!n) return null;
    const r=n.getBoundingClientRect();
    for(let y=Math.round(r.top)+3;y<r.bottom;y+=5)for(let x=Math.round(r.left)+3;x<r.right;x+=5){
      const e=document.elementFromPoint(x,y);
      if(e && (e===n || n.contains(e))) return [x,y];
    }
    return null;
  },sel);
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(()=>localStorage.setItem('vp-mini-size.v1','std'));
  await p.reload();
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.waitForTimeout(500);
  await p.evaluate(()=>{window.__clicks7512=[];document.addEventListener('click',e=>{window.__clicks7512.push(e.target.id||e.target.className||e.target.tagName);},true);});
  await p.evaluate(()=>window.scrollTo(0,300));
  await p.waitForTimeout(250);

  const preview=await pointIn('#frameBox');
  assert.ok(preview,'the mini dock shows its preview');
  const pd=await drag(preview[0],preview[1],-90);
  assert.equal(pd[1],pd[0],`a swipe on the mini player's preview leaves the page where it was (${pd[0]} -> ${pd[1]})`);

  const bar=await pointIn('#miniProg280');
  assert.ok(bar,'the mini dock shows its progress line');
  const bd=await drag(bar[0],bar[1],-90);
  assert.equal(bd[1],bd[0],`a swipe on the mini player's progress line leaves the page where it was (${bd[0]} -> ${bd[1]})`);

  const title=await pointIn('#miniTitle');
  assert.ok(title,'the mini dock shows its title');
  const td=await drag(title[0],title[1],-90);
  assert.equal(td[1],td[0],`a swipe on the mini player's title leaves the page where it was (${td[0]} -> ${td[1]})`);

  // taps on the preview still reach it - the dock's own gesture must survive the guard
  await p.evaluate(()=>{window.__clicks7512=[];});
  await tap(preview[0],preview[1]);
  const clicks=await p.evaluate(()=>window.__clicks7512);
  assert.ok(clicks.length>=1,`a tap on the preview still fires a click (got ${JSON.stringify(clicks)})`);
  // Round 7636: a tap on the preview now grows the player back, and that grow scrolls the player into
  // view - the tap is no longer inert. Put the page back where this test put it before the next swipe.
  await p.evaluate(()=>window.scrollTo(0,300));
  await p.waitForTimeout(700);

  // the control row still scrolls under a finger, and a chip still answers a tap
  const row=await p.evaluate(()=>{const t=document.getElementById('miniTools');const r=t.getBoundingClientRect();return {box:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],scrollTop:t.scrollTop};});
  await p.evaluate(()=>{const t=document.getElementById('miniTools');t.scrollTop=0;});
  const rd=await drag(row.box[0]+Math.round(row.box[2]/2),row.box[1]+Math.round(row.box[3]/2),-60);
  assert.equal(rd[1],rd[0],`a swipe on the control row leaves the page where it was (${rd[0]} -> ${rd[1]})`);
  assert.ok(await p.evaluate(()=>document.getElementById('miniTools').scrollTop)>0,'the control row itself still scrolls');

  // the page still scrolls from a swipe that starts on it
  const pageDrag=await drag(195,300,-90);
  assert.ok(pageDrag[1]>pageDrag[0],`a swipe on the page still scrolls it (${pageDrag[0]} -> ${pageDrag[1]})`);
  console.log('PASS a swipe on the mini player preview, progress line or title no longer scrolls the page, taps and the control row still work');
});
