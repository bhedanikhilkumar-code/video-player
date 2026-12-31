const assert=require('node:assert/strict');
// Round 15046 (worker 8): dragging the car stage's volume slider says the level it is setting.
//
// The slider changed the file's volume and said nothing. Measured at 320x568 on 15033's tree: a drag from 80 to 18
// left the hint line and the live region exactly as they were, while the swipe gesture on the stage's background has
// said "Volume 60%" since round 7553. The slider is the direct control a driver reaches for, and a screen-reader user
// on it hears only the raw range value, so the stage says the level - once every 400 ms while a finger drags, and
// always the level it lands on, without turning a drag into a stream of announcements.
require('./round445-harness.cjs')(async({p,origin,pick,files})=>{
 await p.setViewportSize({width:320,height:568});
 await p.goto(origin+'/?cb=15046-volsay');
 await p.waitForFunction(()=>window.__vpMainOk325);
 await pick([files[0]]);
 await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!!v.currentSrc&&v.readyState>=2;},null,{timeout:20000});
 await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});});
 await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v&&!v.paused&&v.currentTime>0.2;},null,{timeout:15000});
 await p.click('#carBtn287');
 await p.waitForSelector('#vpCar287');
 await p.waitForFunction(()=>{const b=document.querySelector('#vpCar287 .car-vol');return !!b&&b.getBoundingClientRect().height>0;});
 const drag=await p.evaluate(async()=>{
   const ov=document.getElementById('vpCar287'),vol=ov.querySelector('.car-vol'),live=document.getElementById('carNow287');
   const seen=[];const t0=performance.now();
   const mo=new MutationObserver(()=>{const t=live.textContent;if(!seen.length||seen[seen.length-1].text!==t)seen.push({text:t,at:Math.round(performance.now()-t0)});});
   mo.observe(live,{childList:true,characterData:true,subtree:true});
   vol.value='80';vol.dispatchEvent(new Event('input',{bubbles:true}));
   for(let v=80;v>=20;v-=6){await new Promise(r=>setTimeout(r,40));vol.value=String(v);vol.dispatchEvent(new Event('input',{bubbles:true}));}
   const finalAt=performance.now();
   vol.value='18';vol.dispatchEvent(new Event('input',{bubbles:true}));vol.dispatchEvent(new Event('change',{bubbles:true}));
   let settled=null;
   while(performance.now()-finalAt<2000){if(/^Volume\s*18\s*%$/.test((live.textContent||'').trim())){settled=Math.round(performance.now()-finalAt);break;}await new Promise(r=>requestAnimationFrame(r));}
   mo.disconnect();
   return {seen,settled,file:Math.round(document.getElementById('lpVideo').volume*100),live:live.textContent,vol:vol.value};
 });
 assert.equal(drag.file,18,'the drag set the file to 18% ('+JSON.stringify(drag)+')');
 // w8-guardrepair-volsay: the level and its shape are the contract, not the exact spacing of the sentence.
 assert.match((drag.live||'').trim(),/^Volume\s*18\s*%$/,'the stage says the level it landed on: '+JSON.stringify(drag));
 assert.ok(drag.settled!==null&&drag.settled<=250,'it says it within 250 ms of the last move: '+JSON.stringify(drag));
 const said=drag.seen.filter(s=>/^Volume\s*\d+\s*%$/.test((s.text||'').trim()));
 assert.ok(said.length>=1,'the drag said the level at all: '+JSON.stringify(drag));
 // w8-guardrepair-volgaps: the count is the box's, the spacing is the app's. A one-second drag stretched to 16.7 s on a
 // loaded box and produced ten announcements 1.5-2 s apart - the 400 ms throttle was working. Ask the gaps.
 const gaps=said.slice(1).map((x,i)=>x.at-said[i].at);
 assert.ok(gaps.every(g=>g>=350),'the stage says the level at most once per 400 ms ('+JSON.stringify(gaps)+'): '+JSON.stringify(drag));
 console.log('PASS round 15046: the slider drag says '+JSON.stringify(said.map(s=>s.text))+' - landed on "Volume 18%" in '+drag.settled+' ms with the file at 18%');
}).catch(e=>{console.error(e);process.exitCode=1;});
