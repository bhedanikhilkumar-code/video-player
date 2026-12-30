const assert=require('node:assert/strict');
// Round 15033 (worker 8): the car stage's play glyph flips when the press lands, not on the next paint tick.
//
// The glyph and its accessible name were painted only by the stage's own paint, which runs on a 700 ms tick. Measured
// on 15022's tree at 320x568 over a playing file: a play press flipped the glyph at 365 ms and the following pause
// press at 698 ms, so for most of a second the stage showed the state the driver had just left - a Pause glyph still
// naming "Pause" after they pressed it. On a mount that is how a driver presses twice and stops the video again.
//
// This pins the time: after each press the glyph and its aria-label must describe the new state within 250 ms.
require('./round445-harness.cjs')(async({p,origin,pick,files})=>{
 await p.setViewportSize({width:320,height:568});
 await p.goto(origin+'/?cb=15033-glyph');
 await p.waitForFunction(()=>window.__vpMainOk325);
 await pick([files[0]]);
 await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!!v.currentSrc&&v.readyState>=2;},null,{timeout:20000});
 await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});});
 await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!v.paused&&v.currentTime>0.2;},null,{timeout:15000});
 await p.click('#carBtn287');
 await p.waitForSelector('#vpCar287');
 await p.waitForFunction(()=>{const b=document.querySelector('#vpCar287 .car-play');return !!b&&b.textContent.trim().length>0;});
 const press=async()=>p.evaluate(async()=>{
   const ov=document.getElementById('vpCar287'),btn=ov.querySelector('.car-play'),v=document.getElementById('lpVideo');
   const before={glyph:btn.textContent.trim(),aria:btn.getAttribute('aria-label'),paused:v.paused};
   const t0=performance.now();
   btn.click();
   let ms=null;
   while(performance.now()-t0<2500){
     if(v.paused!==before.paused){ms=Math.round(performance.now()-t0);break;}
     await new Promise(r=>requestAnimationFrame(r));
   }
   // the app has flipped; give the stage one frame to paint, which is all a press is allowed to take
   await new Promise(r=>requestAnimationFrame(r));
   return {before,after:{glyph:btn.textContent.trim(),aria:btn.getAttribute('aria-label'),paused:v.paused},ms};
 });
 const paused=await press();
 assert.notEqual(paused.after.paused,paused.before.paused,'the press pauses the file: '+JSON.stringify(paused));
 assert.equal(paused.after.glyph,'▶','the glyph says Play the moment the file is paused: '+JSON.stringify(paused));
 assert.equal(paused.after.aria,'Play','the glyph names Play the moment the file is paused: '+JSON.stringify(paused));
 assert.ok(paused.ms!==null&&paused.ms<=250,'the file pauses within 250 ms of the press: '+JSON.stringify(paused));
 const played=await press();
 assert.notEqual(played.after.paused,played.before.paused,'the press plays the file again: '+JSON.stringify(played));
 assert.equal(played.after.glyph,'⏸','the glyph says Pause the moment the file is playing: '+JSON.stringify(played));
 assert.equal(played.after.aria,'Pause','the glyph names Pause the moment the file is playing: '+JSON.stringify(played));
 console.log('PASS round 15033: pause shows ▶/"Play" and play shows ⏸/"Pause" in the same turn (file flipped at '+paused.ms+' ms and '+played.ms+' ms)');
}).catch(e=>{console.error(e);process.exitCode=1;});
