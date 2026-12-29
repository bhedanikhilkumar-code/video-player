const assert=require('node:assert/strict');
// Round 16018 (worker 8): a click on Load video returns when the link has loaded, not when the player frame stops moving.
//
// The click's handler is synchronous and its last act is to point the player iframe at the embed URL - a subframe
// navigation, which Playwright waits for because the click started it. Measured on this box 2026-12-29: a guard that had
// been green all night hung 8 s at "waiting for scheduled navigations to finish" on a page whose link really did load, and
// at 320x568 the same click alone took 8448 ms - just over Playwright's 8 s default. This pins both halves: the click comes
// back on its own, on both ways a guard clicks the button, and the link it asked for really loads. It says nothing about how
// long the player frame takes - that is the app's business, and a guard that wants the frame still waits for it itself.
require('./round538-harness.cjs')(async({p,origin})=>{
 const fake=require('./fake-player-iframe.cjs');
 await fake.install(p);
 const frameSrc=()=>p.evaluate(()=>{const f=[...document.querySelectorAll('iframe')].map(x=>x.src).filter(s=>/youtube/.test(s));return f[f.length-1]||'';});
 const within=(pr,ms,what)=>Promise.race([pr,new Promise(r=>setTimeout(()=>r('did not return within '+ms+' ms'),ms))]).then(v=>v==='returned'?'returned':(v==='did not return within '+ms+' ms'?v:what+': '+v));
 const plays=(ms)=>p.waitForFunction(()=>!!window.__vpIsPlaying&&window.__vpIsPlaying(),null,{timeout:ms}).then(()=>true,()=>false);

 // 1. the plain form, p.click - what most of the suite uses
 await p.goto(origin+'/?cb=16018a',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__vpMainOk325);
 await p.fill('#linkInput','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
 const click=p.click('#loadBtn').then(()=>'returned',(e)=>String((e&&e.message)||e).split('\n')[0]);
 const first=await within(click,4000,'the Load click');
 assert.equal(first,'returned','the Load click returns while the player frame is still moving ('+first+')');
 const playedA=await plays(20000);
 assert.ok(playedA,'the link that was clicked really loaded and plays');
 const srcA=await frameSrc();
 assert.ok(/dQw4w9WgXcQ/.test(srcA),'the player frame is the embed for the id that was clicked ('+srcA+')');

 // 2. the locator form, the same button the rest of the suite clicks
 await p.goto(origin+'/?cb=16018b',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__vpMainOk325);
 await p.fill('#linkInput','https://www.youtube.com/watch?v=aaaaaaaaaaa');
 const lclick=p.locator('#loadBtn, #load, button:has-text("Load video")').first().click().then(()=>'returned',(e)=>String((e&&e.message)||e).split('\n')[0]);
 const second=await within(lclick,4000,'the locator click on Load');
 assert.equal(second,'returned','the locator click on Load returns the same way ('+second+')');
 const playedB=await plays(20000);
 assert.ok(playedB,'the second link that was clicked really loaded and plays');
 const srcB=await frameSrc();
 assert.ok(/aaaaaaaaaaa/.test(srcB),'the player frame is the embed for the second id ('+srcB+')');

 console.log('PASS round 16018: the Load click returned on its own in both forms, both links loaded ('+srcA.split('/embed/')[1].slice(0,11)+', aaaaaaaaaaa)');
});
