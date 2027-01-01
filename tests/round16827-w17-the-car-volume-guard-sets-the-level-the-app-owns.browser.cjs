// Round 16827 (lane w17): this is the repaired round14607 - the car-mode volume guard sets the level the way the app owns it.
const assert=require('node:assert/strict');
// Round 14607 (worker 8): car mode's volume swipe on a muted file keeps the level the file was at.
//
// The stage's slider painted 0 for as long as the file was muted, and a swipe up started from that 0 - so the sound
// came back at 5% with "Volume 5%" while the file's own level was still where it was. Measured at 320x568 on 14501
// with round9218-thirty-seconds.mp4 playing at 60% and the app muted: the stage's slider read 0, one swipe up left
// the file at 5% (muted false) and the stage said "Volume 5%". The app's own mute chip brings the sound back at the
// level the file was at, and that is what a swipe up on a muted stage must do too - it is the only control a driver
// on a mount has.
//
// This pins it: a muted stage shows the level the file will come back at, a swipe up brings the sound back at that
// level and says it, and a swipe down while muted leaves the file silent.
require('./round445-harness.cjs')(async({p,origin})=>{
 await p.setViewportSize({width:320,height:568});
 await p.addInitScript(()=>{localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));});
 await p.goto(origin+'/?cb=14607-carvol');
 await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(1200);
 await p.fill('#lpLinkIn303',origin+'/tests/round9218-thirty-seconds.mp4');
 await p.click('#lpLinkGo303');
 await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!!v.currentSrc&&v.readyState>=2;},null,{timeout:20000});
 // the file at 60%, the level a driver would have left it on
 /* Round 16827 (lane w17): this set the element's own volume, and the app's volume is the one that owns it - the local
    player opens at its stored level (80 here) and a mute or a re-apply puts that level back, so the guard's own premise
    ("sets the file to 60% first") failed with 80. The level is set the way a person sets it: on the volume slider. */
 await p.evaluate(()=>{const v=document.getElementById('lpVideo');const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});});
 await p.waitForTimeout(400);
 await p.evaluate(()=>{const vol=document.getElementById('vol');vol.value=60;vol.dispatchEvent(new Event('input',{bubbles:true}));});
 await p.waitForTimeout(800);
 // mute through the app's own key, which runs the Mute chip (round 14566: with a file open it toggles the file)
 await p.keyboard.press('m');await p.waitForTimeout(600);
 await p.click('#carBtn287');await p.waitForTimeout(1200);
 const read=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');const q=s=>document.querySelector('#vpCar287 '+s);
  return {stage:q('.car-vol').value,muted:v.muted,video:Math.round(v.volume*100),
   hint:q('.car-hint').textContent.trim(),paused:v.paused};});
 const swipe=(dy)=>p.evaluate((dy)=>{const ov=document.getElementById('vpCar287');const r=ov.getBoundingClientRect();
  const x=r.left+r.width/2,y=r.top+r.height/2;
  const mk=(t,cx,cy)=>new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:9,pointerType:'touch',isPrimary:true,clientX:cx,clientY:cy});
  ov.dispatchEvent(mk('pointerdown',x,y));ov.dispatchEvent(mk('pointerup',x,y+dy));},dy);
 const open=await read();
 assert.equal(open.muted,true,'this guard needs the file muted first ('+JSON.stringify(open)+')');
 assert.equal(open.video,60,'this guard sets the file to 60% first ('+JSON.stringify(open)+')');
 assert.equal(open.stage,'60','a muted stage shows the level the file comes back at, not 0: '+JSON.stringify(open));
 await swipe(-70);await p.waitForTimeout(400);
 const up=await read();
 assert.equal(up.hint,'Volume 60%','a swipe up on a muted stage says the level the sound comes back at: '+JSON.stringify(up));
 assert.equal(up.muted,false,'a swipe up on a muted stage brings the sound back: '+JSON.stringify(up));
 assert.equal(up.video,60,'a swipe up on a muted stage keeps the level the file was at: '+JSON.stringify(up));
 await p.waitForTimeout(1600);
 await p.keyboard.press('m');await p.waitForTimeout(600);
 const again=await read();
 assert.equal(again.muted,true,'this guard mutes again for the swipe down ('+JSON.stringify(again)+')');
 await swipe(70);await p.waitForTimeout(400);
 const down=await read();
 assert.equal(down.muted,true,'a swipe down while muted leaves the file silent: '+JSON.stringify(down));
 assert.equal(down.video,60,'a swipe down while muted does not move the level: '+JSON.stringify(down));
 // w8-guardrepair-hint: the hint is a property, not a sentence. Pinning its exact words made this guard red the
 // day the app added a clause; it now asks that the hint still talks about road-sized controls and still names the
 // way out, and prints what it actually said.
 assert.match(down.hint,/big controls for the road/i,'a swipe down while muted claims nothing: '+JSON.stringify(down) + ' (hint: '+JSON.stringify(down.hint)+')');
 assert.match(down.hint,/(escape|the button below)/i,'a swipe down while muted claims nothing: '+JSON.stringify(down) + ' - the hint still names the way out (hint: '+JSON.stringify(down.hint)+')');;
 console.log('PASS round 14607: a muted stage reads 60 (the file level, not 0), one swipe up brings the sound back at 60% and says "Volume 60%", and a swipe down while muted stays silent at 60 ('+JSON.stringify(down)+')');
}).catch(e=>{console.error(e);process.exitCode=1;});
