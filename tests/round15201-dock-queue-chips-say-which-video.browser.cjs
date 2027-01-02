const assert=require('node:assert/strict');
// Round 15201 (worker 8): the dock's next and previous chips say which video they moved to.
//
// The dock is what a phone shows once the player is scrolled away. Measured at 320x568 with a two-video queue: the queue
// position moved from 1/2 to 2/2 and the dock's status line stayed empty - #nextBtn answers only for its dead ends
// ("The queue is empty." / "That was the last video in the queue.") and answers with silence for the case that works.
// This pins all three: a real switch names the video, and both dead ends say the app's own sentence.
require('./round538-harness.cjs')(async({p,origin})=>{
 const fake=require('./fake-player-iframe.cjs');
 await fake.install(p);
 await p.setViewportSize({width:320,height:568});

 const open=async(cb)=>{
   await p.goto(origin+'/?cb='+cb,{timeout:30000,waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.__vpMainOk325);
   await p.fill('#linkInput','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
   await p.click('#loadBtn');
   await p.waitForFunction(()=>!!window.__vpIsPlaying&&window.__vpIsPlaying(),null,{timeout:20000});
   await p.waitForTimeout(600);
 };
 const dockUp=async()=>{
   await p.evaluate(()=>{window.scrollTo({top:Math.round(document.documentElement.scrollHeight*0.5),behavior:'instant'});window.dispatchEvent(new Event('scroll'));});
   await p.waitForFunction(()=>document.getElementById('playerDock').classList.contains('is-mini'),null,{timeout:30000});
   await p.waitForTimeout(500);
 };
 // read the dock's own status line by its text, whatever its visibility, and wait for a sentence that is not `prev`
 const say=async(prev)=>p.evaluate(async(prev)=>{
   const n=document.getElementById('dockNow15201');
   const t0=performance.now();
   while(performance.now()-t0<6000){
     const t=(n&&n.textContent)||'';
     if(t&&t!==prev)return{text:t,ms:Math.round(performance.now()-t0)};
     await new Promise(r=>setTimeout(r,50));
   }
   return {text:(n&&n.textContent)||'',ms:null};
 },prev);
 const frameSrc=()=>p.evaluate(()=>{
   const f=[...document.querySelectorAll('iframe')].map(x=>x.src).filter(s=>/youtube/.test(s));
   return f[f.length-1]||'';
 });
 const press=async(id)=>p.evaluate((id)=>{const el=document.getElementById(id);if(el)el.click();},id);

 // 1. an empty queue first, on a page that has never held one: the app's own sentence reaches the dock's line
 await open('15201-empty');
 await dockUp();
 await press('miniNext');
 const saidEmpty=await say('');
 assert.equal(saidEmpty.text,'The queue is empty.','with an empty queue the dock says so ('+JSON.stringify(saidEmpty)+')');

 // 2. a real next video in the queue: the dock names the video it moved to, and the video really changes
 await p.fill('#linkInput','https://www.youtube.com/watch?v=aaaaaaaaaaa');
 // w8-guardrepair-click: this click starts a navigation the app does not finish quickly on a loaded box, and
 // p.click waits for it to settle - measured 2027-01-01: "click action done" then 8 s of "waiting for scheduled
 // navigations to finish". The press is made without waiting for that, and the guard then waits for the app's own
 // signal that the row is in the queue.
 await p.click('#queueBtn',{noWaitAfter:true});
 await p.waitForFunction(()=>{try{const st=JSON.parse(localStorage.getItem('vp-library.v1')||'{}');return (st.queue||[]).length>0;}catch(e){return false;}},null,{polling:100,timeout:8000}).catch(()=>{});
 await p.waitForTimeout(300);
 const beforeSrc=await frameSrc();
 await press('miniNext');
 const said1=await say(saidEmpty.text);
 await p.waitForTimeout(1200);
 const afterSrc=await frameSrc();
 assert.ok(/aaaaaaaaaaa/.test(afterSrc),'the next chip moves to the queued video ('+beforeSrc+' -> '+afterSrc+')');
 assert.equal(said1.text,'Playing: Fake player video','the next chip says which video it moved to ('+JSON.stringify(said1)+')');
 assert.ok(said1.ms!==null&&said1.ms<=1500,'it says it promptly ('+JSON.stringify(said1)+')');

 // 3. the last video: the app's own sentence, on the dock's line
 await press('miniNext');
 const said2=await say(said1.text);
 assert.equal(said2.text,'That was the last video in the queue.','at the last video the dock says what the app says ('+JSON.stringify(said2)+')');

 console.log('PASS round 15201: with an empty queue the dock said "'+saidEmpty.text+'"; the next chip moved to the queued video and said "'+said1.text+'" in '+said1.ms+' ms; at the last video it said "'+said2.text+'"');
});
