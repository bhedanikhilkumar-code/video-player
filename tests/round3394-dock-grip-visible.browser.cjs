const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.addStyleTag({content:'#playerDock.is-mini{animation:none!important}'});
  const check=async(w,h)=>{
    await p.setViewportSize({width:w,height:h});
    await p.waitForTimeout(350);
    return p.evaluate(()=>{
      const g=document.getElementById('miniGrip302'), t=document.getElementById('miniTools'), d=document.getElementById('playerDock');
      if(!g||!t) return {missing:true};
      const r=g.getBoundingClientRect(), tr=t.getBoundingClientRect(), dr=d.getBoundingClientRect();
      const cx=r.x+r.width/2, cy=r.y+r.height/2;
      const hit=document.elementFromPoint(cx,cy);
      return {grip:[r.x,r.y,r.width,r.height].map(Math.round),tools:[tr.x,tr.y,tr.width,tr.height].map(Math.round),dock:[dr.x,dr.y,dr.width,dr.height].map(Math.round),
        inside:r.left>=tr.left-0.5&&r.right<=tr.right+0.5&&r.top>=tr.top-0.5&&r.bottom<=tr.bottom+0.5,
        onScreen:r.top>=0&&r.left>=0&&r.bottom<=innerHeight+0.5&&r.right<=innerWidth+0.5,
        scrollLeft:t.scrollLeft, hit:hit?hit.id||hit.className:null, w:r.width,h:r.height};
    });
  };
  for(const [w,h] of [[390,844],[568,320],[844,390]]){
    const m=await check(w,h);
    assert.ok(!m.missing,'the dock has a drag grip');
    assert.equal(m.scrollLeft,0,`${w}x${h}: the control row is not scrolled to reach the grip`);
    assert.ok(m.inside,`${w}x${h}: the grip sits inside the control row without scrolling (${JSON.stringify(m)})`);
    assert.ok(m.onScreen,`${w}x${h}: the grip is on screen (${JSON.stringify(m)})`);
    assert.equal(m.hit,'miniGrip302',`${w}x${h}: a touch at the grip's centre lands on the grip, got ${m.hit}`);
    assert.ok(m.w>=40&&m.h>=40,`${w}x${h}: the grip keeps a finger-sized box`);
  }
  // and it still drags the dock
  await p.setViewportSize({width:568,height:320});
  await p.waitForTimeout(300);
  const g=await p.locator('#miniGrip302').boundingBox();
  const before=await p.evaluate(()=>{const r=document.getElementById('playerDock').getBoundingClientRect();return [Math.round(r.x),Math.round(r.y)];});
  await p.mouse.move(g.x+g.width/2,g.y+g.height/2);
  await p.mouse.down();
  await p.mouse.move(40,60,{steps:4});
  await p.mouse.up();
  await p.waitForTimeout(400);
  const after=await p.evaluate(()=>{const r=document.getElementById('playerDock').getBoundingClientRect();return [Math.round(r.x),Math.round(r.y)];});
  assert.ok(Math.abs(after[0]-before[0])>40||Math.abs(after[1]-before[1])>40,`a drag from the grip still moves the dock (${before} -> ${after})`);
  console.log('PASS the dock drag grip is visible and touchable in portrait and both landscapes without scrolling the control row');
});
