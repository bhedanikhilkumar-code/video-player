const assert=require('node:assert/strict');
// Round 14995 (worker 8): a +-10 press says where it landed at once, not a tick later or never.
//
// Round 14910 gave the car stage a position line and made the +-10 buttons announce where they landed - but the
// announcement waited for the line to repaint, and the line repaints on the stage's own 700 ms tick. Measured on
// 14910 over a paused device file: the press was silent on 2 of 3 runs, and when it did speak it spoke between 100
// and 700 ms later. On a mount the phone is out of reach; an announcement that arrives a second late, or not at all,
// is the same as none. The press knows where it is sending the file, so it must say it before it returns.
//
// This pins the timing: the live region carries the landing clock in the same turn as the press, and it names the
// place the seek went to (about ten seconds on from where the file was), not where it used to be.
require('./round445-harness.cjs')(async({p,origin,pick,files})=>{
 await p.setViewportSize({width:320,height:568});
 await p.goto(origin+'/?cb=14995-carsay');
 await p.waitForFunction(()=>window.__vpMainOk325);
 await pick([files[0]]);
 await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!!v.currentSrc&&v.readyState>=2;},null,{timeout:20000});
 await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});});
 await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!v.paused&&v.currentTime>0.2;},null,{timeout:15000});
 await p.click('#carBtn287');
 await p.waitForSelector('#vpCar287');
 await p.waitForFunction(()=>{const e=document.querySelector('#vpCar287 #carPos287');return !!e&&e.getBoundingClientRect().height>0;});
 // pause so the file does not move while this is measured
 await p.evaluate(()=>{const b=document.querySelector('#vpCar287 .car-play');if(b)b.click();});
 await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&v.paused;},null,{timeout:8000});
 const before=await p.evaluate(()=>({t:document.getElementById('lpVideo').currentTime,
   live:document.getElementById('carNow287').textContent, pos:document.querySelector('#vpCar287 #carPos287').textContent}));
 // one press, then read the live region in the same turn: no waiting, because the sentence must already be there
 const said=await p.evaluate(()=>{document.querySelector('#vpCar287 .car-fwd').click();
   return document.getElementById('carNow287').textContent;});
 const t=await p.evaluate(()=>document.getElementById('lpVideo').currentTime);
 assert.match(said,/^\d+:\d\d(:\d\d)? \/ \d+:\d\d(:\d\d)?$/,'the press says where it landed before it returns, in the stage\'s own clock: '+JSON.stringify({before,said,t}));
 const secOf=s=>{const m=String(s).match(/^(\d+):(\d\d)(?::(\d\d))?/);return m?(m[3]?Number(m[1])*3600+Number(m[2])*60+Number(m[3]):Number(m[1])*60+Number(m[2])):NaN;};
 const named=secOf(said), landed=Math.round(t), was=Math.round(before.t);
 assert.ok(Math.abs(named-landed)<=1,'the sentence names where the file is now ('+named+' against '+landed+', from '+was+')');
 assert.ok(landed>=was+5,'the press moved the file about ten seconds on ('+was+' -> '+landed+')');
 console.log('PASS round 14995: the +-10 press says "'+said+'" in the same turn, and the file is at '+landed+' s having been at '+was+' s');
}).catch(e=>{console.error(e);process.exitCode=1;});
