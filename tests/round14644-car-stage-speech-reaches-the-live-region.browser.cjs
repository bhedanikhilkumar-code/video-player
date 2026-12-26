const assert=require('node:assert/strict');
// Round 14644 (worker 8): the car stage's speech reaches its own live region, not only the visible hint line.
//
// Round 8702 gave the stage a live region (#carNow287, role=status) and wrote the idle sentence into it as well as
// the hint line, because a driver on a mount may not be looking at the screen. Every message the stage speaks after
// that - the volume and the queue moves from round 7553's swipes, and the truthful versions rounds 14509 and 14607
// gave them - goes through say553, which writes the hint line and stops. Measured at 320x568 on 14501 with
// round9218-thirty-seconds.mp4 playing: a swipe down left the hint reading "Volume 95%" and #carNow287 empty, so a
// screen-reader user heard nothing at all while the person beside them read the level.
//
// This pins it: whatever the stage says must land in the live region too, word for word.
require('./round445-harness.cjs')(async({p,origin})=>{
 await p.setViewportSize({width:320,height:568});
 await p.addInitScript(()=>{localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));});
 await p.goto(origin+'/?cb=14644-carsay');
 await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(1200);
 await p.fill('#lpLinkIn303',origin+'/tests/round9218-thirty-seconds.mp4');
 await p.click('#lpLinkGo303');
 await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!!v.currentSrc&&v.readyState>=2;},null,{timeout:20000});
 await p.evaluate(()=>{const v=document.getElementById('lpVideo');const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});});
 await p.waitForTimeout(1000);
 await p.click('#carBtn287');await p.waitForTimeout(1200);
 const read=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');const q=s=>document.querySelector('#vpCar287 '+s);
  return {hint:q('.car-hint').textContent.trim(),live:(document.getElementById('carNow287')||{}).textContent,
   stage:q('.car-vol').value,video:Math.round(v.volume*100)};});
 const swipe=(dy)=>p.evaluate((dy)=>{const ov=document.getElementById('vpCar287');const r=ov.getBoundingClientRect();
  const x=r.left+r.width/2,y=r.top+r.height/2;
  const mk=(t,cx,cy)=>new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:9,pointerType:'touch',isPrimary:true,clientX:cx,clientY:cy});
  ov.dispatchEvent(mk('pointerdown',x,y));ov.dispatchEvent(mk('pointerup',x,y+dy));},dy);
 const open=await read();
 assert.equal(open.stage,'100','this guard needs the file at full volume first ('+JSON.stringify(open)+')');
 await swipe(70);await p.waitForTimeout(400);
 const down=await read();
 assert.equal(down.hint,'Volume 95%','a swipe down from 100 says 95: '+JSON.stringify(down));
 assert.equal(down.live,'Volume 95%','a swipe the stage speaks must also land in the stage\'s live region, the way round 8702\'s idle sentence does: '+JSON.stringify(down));
 assert.equal(down.video,95,'the file plays at the level the stage said: '+JSON.stringify(down));
 console.log('PASS round 14644: a swipe down from 100 says "Volume 95%" and the same sentence is in the stage\'s live region ('+JSON.stringify(down)+')');
}).catch(e=>{console.error(e);process.exitCode=1;});
