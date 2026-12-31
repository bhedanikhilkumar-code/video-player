const assert=require('node:assert/strict');
// Round 16908 (worker 8): the control panel names its cards in one row, and one tap brings a card to the top of the screen.
//
// Measured 2026-12-30 at 390x844 after a link loads: #controls is 33,706 px - fifteen cards of chips, ctl-sleep 3,846 px down
// the page - so reaching the Sleep card meant scrolling through everything in front of it. Nothing is hidden by this round:
// a short row at the top names every card, a tap scrolls that card to the top, and a card's own heading stays at the top of
// the screen while its card is the one you are in. This pins the route, not the panel's length: the length is the design.
require('./round538-harness.cjs')(async({p,origin})=>{
 const T0=Date.now();
 const step=(m)=>console.log('  '+((Date.now()-T0)/1000).toFixed(1)+'s '+m);
 const read=async(fn,label,ms)=>{
   // A read that never returns is the defect, not a slow guard: this box measured 8-10 s page loads all night, and
   // 05:05 measured the main thread still blocked 75 s after playback started. 30 s is far past anything the app does.
   let t;
   const limit=new Promise((_,rej)=>{t=setTimeout(()=>rej(new Error(label+' timed out after '+Math.round(ms/1000)+'s')),ms);});
   try { return await Promise.race([p.evaluate(fn),limit]); }
   finally { clearTimeout(t); }
 };
 const fake=require('./fake-player-iframe.cjs');
 await fake.install(p);
 for (const w of (process.env.W||'320,390').split(',').map(Number)) {
   await p.setViewportSize({width:w,height:844});
   await p.goto(origin+'/?cb=jump'+w,{waitUntil:'domcontentloaded',timeout:90000});
   step(w+' goto');
   try {
     await p.waitForFunction(()=>window.__vpMainOk325,null,{polling:250,timeout:60000});
   } catch(e) { throw new Error('probe timed out, page blocked: main script never signalled __vpMainOk325 at '+w+' wide ('+e.message.split('\n')[0]+')'); }
   step(w+' main ok');
   await p.fill('#linkInput','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
   await p.evaluate(()=>document.getElementById('loadBtn').click());
   step(w+' clicked load');
   try {
     await p.waitForFunction(()=>!!window.__vpIsPlaying&&window.__vpIsPlaying(),null,{polling:250,timeout:45000});
   } catch(e) { throw new Error('probe timed out, page blocked: playback never started after Load at '+w+' wide ('+e.message.split('\n')[0]+')'); }
   step(w+' playing');
   await p.waitForTimeout(1200);
   // Two reads, not six: every evaluate on this box costs 15-20 s once a link is loaded (06:00: the read after
   // playback returned at 41.2 s, 17.3 s after the page said it was playing), so the guard batches what it measures.
   const info=await read(()=>{
     const row=document.getElementById('ctlJumpRow');
     const sleep=document.getElementById('ctl-sleep');
     const r=sleep?sleep.getBoundingClientRect():null;
     const sr=document.getElementById('ctl-sleep').getBoundingClientRect();
     return {hasRow:!!row,chips:row?row.querySelectorAll('.chip').length:0,hasSleepChip:!!document.getElementById('ctlJump-ctl-sleep'),
       sleepDown:r?Math.round(r.top+window.scrollY):null,panel:Math.round(document.getElementById('controls').getBoundingClientRect().height),
       rowH:row?Math.round(row.getBoundingClientRect().height):0,
       beforeTop:Math.round(sr.top),beforeScrollY:Math.round(window.scrollY)};
   },w+' wide: controls read',30000);
   step(w+' read controls');
   assert.ok(info.hasRow&&info.chips>=6,'the panel names its cards in one row at '+w+' wide ('+JSON.stringify(info)+')');
   assert.ok(info.hasSleepChip,'and one of them is the Sleep card ('+JSON.stringify(info)+')');
   const after=await read(async()=>{
     const b=document.getElementById('ctlJump-ctl-sleep');
     if(b)b.click();
     await new Promise(r=>setTimeout(r,1000));
     const sr=document.getElementById('ctl-sleep').getBoundingClientRect();
     const h=document.getElementById('ctl-sleep').querySelector('h3');
     const hr=h.getBoundingClientRect();
     return {top:Math.round(sr.top),scrollY:Math.round(window.scrollY),stickTop:Math.round(hr.top),stickPos:getComputedStyle(h).position};
   },w+' wide: chip click and after-read',45000);
   step(w+' tapped the chip');
   assert.ok(after.top>=0&&after.top<200,'one tap brings the Sleep card to the top of the screen at '+w+' wide ('+JSON.stringify({top:info.beforeTop,scrollY:info.beforeScrollY})+' -> '+JSON.stringify(after)+')');
   assert.equal(after.stickPos,'sticky','a card heading stays at the top of the screen while its card is in view ('+JSON.stringify(after)+')');
   console.log('at '+w+' wide the panel is '+info.panel+' px, the jump row is '+info.rowH+' px tall, Sleep sat '+info.sleepDown+' px down the page, and '+info.chips+' chips make it one tap');
 }
 console.log('PASS round 16908: the panel names its cards, one tap brings Sleep to the top, and its heading stays there');
});
