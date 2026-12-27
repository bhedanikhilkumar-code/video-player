const assert=require('node:assert/strict');
// Round 14926 (worker 8): on a short landscape screen the car stage keeps its own controls on screen.
//
// Round 7558 capped the video preview at 42% of the stage so the controls always keep room, but that cap is not enough
// once the screen is short. Measured with a video up on 14910 (and on the tree before it, so the position line is not
// what caused it): at 480x240 the stage scrolled to 259 against 240 and the Exit chip sat at 277 - 37px below the
// fold, the one control a driver needs; at 568x200 it was 214 against 200 with the chip at 260. The preview took 101px
// and 84px of those screens while the content needed 158px and 130px.
//
// This pins the outcome: with a video up, on a short landscape screen, the stage does not scroll and the transport row
// and the Exit chip are fully on screen; and on a portrait phone the preview is still there, so the fix is a tradeoff
// on short screens rather than the preview switched off everywhere.
require('./round445-harness.cjs')(async({p,origin})=>{
 await p.addInitScript(()=>{localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));});
 await p.setViewportSize({width:480,height:240});
 await p.route('**youtube-nocookie.com/embed/**',route=>route.fulfill({status:200,contentType:'text/html',
  body:'<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100,playerState:1}}),"*");if(++n>=20)clearInterval(t);},300);</script>'}));
 await p.goto(origin+'/?cb=14926-carfit');
 await p.waitForFunction(()=>window.__vpMainOk325);
 await p.waitForFunction(()=>document.getElementById('loadBtn'));
 await p.fill('#linkInput','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
 await p.click('#loadBtn');
 await p.waitForFunction(()=>Number(document.getElementById('seek').value)>=9,null,{timeout:20000});
 await p.waitForFunction(()=>/\d/.test((document.getElementById('timeLabel')||{}).textContent||''));
 await p.click('#carBtn287');
 await p.waitForSelector('#vpCar287');
 // poll for the stage's first paint instead of a fixed wait
 await p.waitForFunction(()=>{const e=document.querySelector('#vpCar287 .car-exit');return !!e&&e.getBoundingClientRect().height>0;});
 const read=()=>p.evaluate(()=>{const o=document.getElementById('vpCar287');
  const box=el=>{const r=el.getBoundingClientRect();return {t:Math.round(r.top),b:Math.round(r.bottom),l:Math.round(r.left),r:Math.round(r.right),h:Math.round(r.height)};};
  const btns=[...o.querySelectorAll('.car-row button')].map(b=>({cls:b.className.split(' ').pop(),...box(b)}));
  return {vw:innerWidth,vh:innerHeight,scrolls:o.scrollHeight>o.clientHeight+1,sh:o.scrollHeight,ch:o.clientHeight,
   exit:box(o.querySelector('.car-exit')),row:box(o.querySelector('.car-row')),btns,
   withVideo:o.classList.contains('car-with-video432'),
   pos:(o.querySelector('#carPos287')||{}).textContent||null};});
 const short=await read();
 assert.equal(short.scrolls,false,'on a 480x240 screen with a video up the stage fits without scrolling ('+JSON.stringify(short)+')');
 assert.ok(short.exit.b<=short.vh,'the Exit chip is fully on a 480x240 screen ('+JSON.stringify(short)+')');
 short.btns.forEach(b=>{assert.ok(b.b<=short.vh&&b.t>=0,'the '+b.cls+' button is fully on a 480x240 screen ('+JSON.stringify(b)+' of '+short.vh+')');
  assert.ok(b.h>=44,'the '+b.cls+' button is still a 44px target ('+JSON.stringify(b)+')');});
 // the same on the 568x200 screen round 3515 was written for
 await p.setViewportSize({width:568,height:200});
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const thin=await read();
 assert.equal(thin.scrolls,false,'on a 568x200 screen with a video up the stage fits without scrolling ('+JSON.stringify(thin)+')');
 assert.ok(thin.exit.b<=thin.vh,'the Exit chip is fully on a 568x200 screen ('+JSON.stringify(thin)+')');
 // and a portrait phone keeps the preview, so this is a short-screen tradeoff and not the preview switched off
 await p.setViewportSize({width:320,height:568});
 // the preview comes back only after the stage's own tick has re-measured the screen
 await p.waitForFunction(()=>{const o=document.getElementById('vpCar287');return !!o&&o.classList.contains('car-with-video432');},null,{timeout:8000});
 const tall=await read();
 assert.equal(tall.withVideo,true,'a portrait phone still shows the video preview ('+JSON.stringify(tall)+')');
 assert.equal(tall.scrolls,false,'a portrait phone still fits ('+JSON.stringify(tall)+')');
 assert.ok(tall.pos&&/^\d+:\d\d/.test(tall.pos),'the position line is still there in portrait ('+JSON.stringify(tall)+')');
 console.log('PASS round 14926: 480x240 with a video up fits (exit at '+short.exit.b+' of '+short.vh+', no scroll), 568x200 fits (exit at '+thin.exit.b+' of '+thin.vh+'), and 320x568 still shows the preview with its position line ('+JSON.stringify(tall.pos)+')');
}).catch(e=>{console.error(e);process.exitCode=1;});
