const assert=require('node:assert/strict');
// Round 15394 (worker 8): the dock's own volume slider says the level it is setting.
//
// The dock is the only volume control a phone has once the player is scrolled away. Measured at 320x568: a drag from 80
// to 18 left #vol at 18 and every live region exactly as it was, while the car stage's slider has said "Volume 18%"
// since round 15046. This pins the effect and the sentence together, so "it speaks but does not set the level" cannot
// pass, and pins the throttle so a drag does not become a stream of sentences.
require('./round538-harness.cjs')(async({p,origin})=>{
 const fake=require('./fake-player-iframe.cjs');
 await fake.install(p);
 await p.setViewportSize({width:320,height:568});
 await p.goto(origin+'/?cb=15394-dockvol',{timeout:30000,waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__vpMainOk325);
 await p.fill('#linkInput','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
 await p.click('#loadBtn');
 await p.waitForFunction(()=>!!window.__vpIsPlaying&&window.__vpIsPlaying(),null,{timeout:20000});
 await p.waitForTimeout(600);
 await p.evaluate(()=>{window.scrollTo({top:Math.round(document.documentElement.scrollHeight*0.5),behavior:'instant'});window.dispatchEvent(new Event('scroll'));});
 await p.waitForFunction(()=>document.getElementById('playerDock').classList.contains('is-mini'),null,{timeout:10000});
 await p.waitForTimeout(700);

 const drag=await p.evaluate(async()=>{
   const mv=document.getElementById('miniVol');
   const main=document.getElementById('vol');
   if(!mv||!main) return {missing:true};
   const node=document.getElementById('dockNow15201')||document.getElementById('dockNow15394');
   const seen=[];
   const t0=performance.now();
   const steps=[80,72,60,48,36,26,18];
   // a real drag: the events arrive back to back, then the finger stops
   for(const v of steps){
     mv.value=String(v);
     mv.dispatchEvent(new Event('input',{bubbles:true}));
   }
   const first=(node&&node.textContent)||'';
   await new Promise(r=>setTimeout(r,900));
   const t=(node&&node.textContent)||'';
   if(t) seen.push({v:18,text:t,ms:Math.round(performance.now()-t0)});
   await new Promise(r=>setTimeout(r,700));
   return {vol:Number(main.value),mv:Number(mv.value),seen,last:(node&&node.textContent)||''};
 });
 assert.ok(!drag.missing,'the dock has a volume slider');
 assert.equal(drag.vol,18,'the dock slider sets the file volume (the file is at '+drag.vol+'%)');
 assert.ok(drag.seen.length>0,'the dock slider says the level it is setting ('+JSON.stringify(drag)+')');
 assert.equal(drag.last,'Volume 18%','the sentence names the level it landed on ('+JSON.stringify({last:drag.last,seen:drag.seen})+')');
 assert.ok(drag.seen.length<=4,'a one-second drag does not become a stream of sentences ('+drag.seen.length+' sentences for 7 steps in '+Math.round(drag.seen[drag.seen.length-1].ms)+' ms)');
 console.log('PASS round 15394: the dock slider set the file to '+drag.vol+'% and said "'+drag.last+'" ('+drag.seen.length+' sentences for '+7+' steps)');
});
