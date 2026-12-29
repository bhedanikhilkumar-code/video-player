const assert=require('node:assert/strict');
// Round 15022 (worker 8): a next or previous press in car mode says which video started, at once.
//
// The stage learned the new title from its own paint, which runs on a 700 ms tick. Measured on the tree before this
// round, over a three-file queue at 320x568: next press -> the title and the "Now playing" sentence both arrived at
// 747 ms, previous -> 526 ms, while the app's own value for the new file (the file name the stage reads) was already
// there at 120 ms. On a mount the phone is out of reach, so most of a second of silence is a driver pressing next and
// hearing nothing. Round 14995 fixed the same disease on the +-10 buttons; this is the queue buttons.
//
// This pins the time, not the existence: both the title and the sentence must change within 250 ms of the press -
// comfortably under the 700 ms tick and above the 120 ms the app itself needs.
require('./round445-harness.cjs')(async({p,origin,pick,files})=>{
 await p.setViewportSize({width:320,height:568});
 await p.goto(origin+'/?cb=15022-nextlat');
 await p.waitForFunction(()=>window.__vpMainOk325);
 await pick(files);
 await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!!v.currentSrc&&v.readyState>=2;},null,{timeout:20000});
 await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});});
 await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!v.paused&&v.currentTime>0.2;},null,{timeout:15000});
 await p.click('#carBtn287');
 await p.waitForSelector('#vpCar287');
 await p.waitForFunction(()=>{const e=document.querySelector('#vpCar287 .car-title');return !!e&&e.textContent.length>0;});
 const press=async(sel)=>p.evaluate(async(sel)=>{
   const ov=document.getElementById('vpCar287'),live=document.getElementById('carNow287'),title=ov.querySelector('.car-title');
   const before={live:live.textContent,title:title.textContent};
   const t0=performance.now();
   ov.querySelector(sel).click();
   let liveMs=null,titleMs=null;
   while(performance.now()-t0<2500){
     if(liveMs===null&&live.textContent!==before.live)liveMs=Math.round(performance.now()-t0);
     if(titleMs===null&&title.textContent!==before.title)titleMs=Math.round(performance.now()-t0);
     if(liveMs!==null&&titleMs!==null)break;
     await new Promise(r=>requestAnimationFrame(r));
   }
   return {before,after:{live:live.textContent,title:title.textContent},liveMs,titleMs};
 },sel);
 // wait for the queue button the stage will press to be live, rather than pressing into a disabled one
 await p.waitForFunction(()=>{const b=document.getElementById('lpNext');return !!b&&!b.disabled;},null,{timeout:10000});
 const next=await press('.car-next');
 assert.notEqual(next.after.title,next.before.title,'the stage names the new file after next: '+JSON.stringify(next));
 assert.ok(next.titleMs!==null&&next.titleMs<=250,'the title changes within 250 ms of the press, not on the 700 ms tick: '+JSON.stringify(next));
 assert.ok(next.liveMs!==null&&next.liveMs<=250,'the "Now playing" sentence arrives within 250 ms of the press: '+JSON.stringify(next));
 assert.match(next.after.live,/^Now playing: /,'the sentence names the new video: '+JSON.stringify(next));
 await p.waitForFunction(()=>{const b=document.getElementById('lpPrev');return !!b&&!b.disabled;},null,{timeout:10000});
 const prev=await press('.car-prev');
 assert.notEqual(prev.after.title,prev.before.title,'the stage names the new file after previous: '+JSON.stringify(prev));
 assert.ok(prev.titleMs!==null&&prev.titleMs<=250,'the title changes within 250 ms of a previous press: '+JSON.stringify(prev));
 assert.ok(prev.liveMs!==null&&prev.liveMs<=250,'the "Now playing" sentence arrives within 250 ms of a previous press: '+JSON.stringify(prev));
 console.log('PASS round 15022: next says "'+next.after.live+'" in '+next.liveMs+' ms (title '+next.titleMs+' ms), previous in '+prev.liveMs+' ms (title '+prev.titleMs+' ms)');
}).catch(e=>{console.error(e);process.exitCode=1;});
