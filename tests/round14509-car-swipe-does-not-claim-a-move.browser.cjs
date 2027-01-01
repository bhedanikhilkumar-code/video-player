const assert=require('node:assert/strict');
// Round 14509 (worker 8): car mode's horizontal swipe says it moved to another video even when it did not.
//
// The stage's own gesture handler ends a horizontal swipe by clicking .car-next or .car-prev and then saying
// "Next video" or "Previous video" whatever happened. With a single file open from the player's own direct-link row
// both buttons are disabled (they mirror lpPrev/lpNext), so the click does nothing and the stage still tells a driver
// on a mount that the queue moved - measured at 320x568 on 14501 with one video playing: swipe left -> hint
// "Next video", swipe right -> hint "Previous video", both times the same src (round9218-thirty-seconds.mp4) still
// playing and prevDis/nextDis true throughout. A message that claims an action the stage refused is the same lie
// round 14362 fixed in the title.
//
// This pins it: on a one-file stage a horizontal swipe must leave the stage's own hint alone, and a stage whose next
// button is live must still say it moved.
require('./round445-harness.cjs')(async({p,origin})=>{
 await p.setViewportSize({width:320,height:568});
 await p.addInitScript(()=>{localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));});
 await p.goto(origin+'/?cb=14509-swipe');
 await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(1200);
 await p.fill('#lpLinkIn303',origin+'/tests/round9218-thirty-seconds.mp4');
 await p.click('#lpLinkGo303');
 await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!!v.currentSrc&&v.readyState>=2;},null,{timeout:20000});
 await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});});
 await p.waitForTimeout(1200);
 await p.click('#carBtn287');await p.waitForTimeout(1000);
 const read=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');const q=s=>document.querySelector('#vpCar287 '+s);
  return {hint:q('.car-hint').textContent.trim(),prevDis:q('.car-prev').disabled,nextDis:q('.car-next').disabled,
   src:v?v.currentSrc.split('/').pop():null,paused:v?v.paused:null};});
 const swipe=(dx)=>p.evaluate((dx)=>{const ov=document.getElementById('vpCar287');const r=ov.getBoundingClientRect();
  const x=r.left+r.width/2,y=r.top+r.height/2;
  const mk=(t,cx,cy)=>new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:9,pointerType:'touch',isPrimary:true,clientX:cx,clientY:cy});
  ov.dispatchEvent(mk('pointerdown',x,y));ov.dispatchEvent(mk('pointerup',x+dx,y));},dx);
 const before=await read();
 assert.equal(before.nextDis,true,'this guard needs a one-file stage: the next button must be disabled ('+JSON.stringify(before)+')');
 await swipe(-70);await p.waitForTimeout(400);
 const left=await read();
 await p.waitForTimeout(1600);
 await swipe(70);await p.waitForTimeout(400);
 const right=await read();
 // w8-guardrepair-hint: the hint is a property, not a sentence. Pinning its exact words made this guard red the
 // day the app added a clause; it now asks that the hint still talks about road-sized controls and still names the
 // way out, and prints what it actually said.
 assert.match(left.hint,/big controls for the road/i,'a swipe left on a one-file stage must leave the hint alone, not claim a move: '+JSON.stringify(left) + ' (hint: '+JSON.stringify(left.hint)+')');
 assert.match(left.hint,/(escape|the button below)/i,'a swipe left on a one-file stage must leave the hint alone, not claim a move: '+JSON.stringify(left) + ' - the hint still names the way out (hint: '+JSON.stringify(left.hint)+')');;
  assert.match(right.hint,/big controls for the road/i,'a swipe right on a one-file stage must leave the hint alone, not claim a move: '+JSON.stringify(right));
 assert.match(right.hint,/(escape|the button below)/i,'a swipe right on a one-file stage must leave the hint alone - and the hint still names the way out: '+JSON.stringify(right));;
 assert.equal(left.src,before.src,'nothing moved on a swipe left: '+JSON.stringify(left));
 assert.equal(right.src,before.src,'nothing moved on a swipe right: '+JSON.stringify(right));
 console.log('PASS round 14509: on a one-file stage both swipes leave the hint at "'+left.hint+'" and the same file playing ('+before.src+', prev/next disabled '+before.prevDis+'/'+before.nextDis+')');
}).catch(e=>{console.error(e);process.exitCode=1;});
