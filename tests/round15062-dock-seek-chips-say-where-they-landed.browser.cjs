const assert=require('node:assert/strict');
// Round 15062 (worker 8): the dock's +-10 chips say where they landed, and they do move the video.
//
// The dock is what a phone shows once the player is scrolled away, and its +-10 chips moved the video silently:
// measured at 320x568 on a stateful fake player (tests/fake-player-iframe.cjs, which tracks time and answers seeks),
// forward took the video from 0:33 to 0:43 while the toast and every live region stayed empty - against the car
// stage's own +-10, which has said where it landed since round 14995.
//
// This pins both halves together, so "it speaks but does not seek" cannot pass: the video must move by the step AND
// the dock must say the position it moved to, within 250 ms. The file is paused first so the clock cannot drift
// between the press and the read.
require('./round538-harness.cjs')(async({p,origin})=>{
 const fake=require('./fake-player-iframe.cjs');
 await fake.install(p);
 await p.setViewportSize({width:320,height:568});
 await p.goto(origin+'/?cb=15062-docksay');
 await p.waitForFunction(()=>window.__vpMainOk325);
 await p.fill('#linkInput','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
 await p.click('#loadBtn');
 await p.waitForFunction(()=>!!window.__vpIsPlaying&&window.__vpIsPlaying(),null,{timeout:20000});
 await p.waitForTimeout(600);
 await fake.setTime(p,30);
 await p.waitForTimeout(300);
 await p.evaluate(()=>{window.scrollTo({top:Math.round(document.documentElement.scrollHeight*0.5),behavior:'instant'});window.dispatchEvent(new Event('scroll'));});
 await p.waitForFunction(()=>document.getElementById('playerDock').classList.contains('is-mini'),null,{timeout:10000});
 await p.waitForFunction(()=>Number(document.getElementById('seek').max)>1,null,{timeout:15000});
 // pause, so the clock is a number that holds still while this is measured
 await p.evaluate(()=>document.getElementById('miniPlay').click());
 await p.waitForFunction(()=>!window.__vpIsPlaying(),null,{timeout:10000});
 await p.waitForTimeout(300);
 const readSeek=()=>p.evaluate(()=>Number(document.getElementById('seek').value));
 // The dock's chips act about 440 ms after the press (measured: the seek itself lands there), so the ceiling is about
 // the announcement following the action, not about the action following the finger: the sentence must arrive within
 // 250 ms of the video actually moving.
 const press=async(id)=>p.evaluate(async(id)=>{
   const node=document.getElementById('dockNow15062');
   const el=document.getElementById(id);
   if(!el)return {missing:true};
   const seekEl=document.getElementById('seek');
   const start=Number(seekEl.value);
   const t0=performance.now();
   el.click();
   let effectMs=null,saidMs=null,text=null;
   while(performance.now()-t0<3000){
     const now=performance.now()-t0;
     if(effectMs===null&&Number(seekEl.value)!==start)effectMs=Math.round(now);
     if(saidMs===null&&node&&(node.textContent||'')){saidMs=Math.round(now);text=node.textContent;}
     if(effectMs!==null&&saidMs!==null)break;
     await new Promise(r=>setTimeout(r,10));
   }
   await new Promise(r=>setTimeout(r,250));
   return {effectMs,saidMs,text,start,end:Number(seekEl.value)};
 },id);
 const before=await readSeek();
 const fwd=await press('miniFwd');
 const afterFwd=fwd.end;
 assert.ok(Math.abs((afterFwd-before)-10)<=1,'the forward chip moves the video about ten seconds ('+before+' -> '+afterFwd+', press '+JSON.stringify(fwd)+')');
 assert.ok(fwd.saidMs!==null,'the forward chip says where it landed: '+JSON.stringify(fwd));
 assert.ok(Math.abs(fwd.saidMs-fwd.effectMs)<=250,'it says it within 250 ms of the video moving ('+JSON.stringify(fwd)+')');
 assert.match(fwd.text,/^0:4\d \/ 1:00$/,'the sentence names the new position: '+JSON.stringify(fwd));
 const rew=await press('miniRew');
 const afterRew=rew.end;
 assert.ok(Math.abs((afterRew-afterFwd)+10)<=1,'the back chip moves the video about ten seconds back ('+afterFwd+' -> '+afterRew+')');
 assert.ok(rew.saidMs!==null&&Math.abs(rew.saidMs-rew.effectMs)<=250,'the back chip says where it landed as it lands: '+JSON.stringify(rew));
 assert.match(rew.text,/^0:3\d \/ 1:00$/,'the back chip names the position it went back to: '+JSON.stringify(rew));
 console.log('PASS round 15062: forward '+before+' -> '+afterFwd+' (moved at '+fwd.effectMs+' ms, said "'+fwd.text+'" at '+fwd.saidMs+' ms); back to '+afterRew+' (moved '+rew.effectMs+' ms, said "'+rew.text+'" '+rew.saidMs+' ms)');
}).catch(e=>{console.error(e);process.exitCode=1;});
