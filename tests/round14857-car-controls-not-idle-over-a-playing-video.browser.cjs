const assert=require('node:assert/strict');
// Round 14857 (worker 8): car mode's five big controls and its play glyph answer the same question.
//
// The stage's controls refused a press with "Nothing is playing yet - start a video first." whenever no <video>
// element carried a currentSrc, while its own play glyph asked isPlaying(), which reads the app's YouTube state. A
// YouTube video has no <video> element with a currentSrc in this page, so with YouTube playing the glyph said Pause
// and every press was refused - measured at 320x568 on 14652 by setting the app's own hook window.__vpIsPlaying:
// glyph "⏸" with aria-label "Pause", and play, forward and next each answering "Nothing is playing yet - start a
// video first." in both the hint line and the live region. On a car mount that is every control dead over a playing
// picture.
//
// This pins both sides: with nothing playing the sentence stays exactly as it was, and with the app reporting a
// playing video no control may say it.
require('./round445-harness.cjs')(async({p,origin})=>{
 const IDLE='Nothing is playing yet - start a video first.';
 await p.setViewportSize({width:320,height:568});
 await p.addInitScript(()=>{localStorage.setItem('vp-tour.v1','1');
  localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));});
 await p.goto(origin+'/?cb=14857-caridle');
 await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(1200);
 await p.evaluate(()=>{const b=document.getElementById('carBtn287');if(b)b.click();});
 await p.waitForTimeout(1200);
 const read=()=>p.evaluate(()=>{const q=s=>document.querySelector('#vpCar287 '+s);
  const btn=q('.car-play');
  return {glyph:btn.textContent.trim(),aria:btn.getAttribute('aria-label'),hint:q('.car-hint').textContent.trim(),
   live:(document.getElementById('carNow287')||{}).textContent,yt:!!(window.__vpIsPlaying&&window.__vpIsPlaying())};});
 const press=(sel)=>p.evaluate((sel)=>{const b=document.querySelector('#vpCar287 '+sel);if(b)b.click();},sel);
 // Round 15428 (worker 8): a fixed wait after a press is the guard measuring its own timer, not the app. Each press now
 // waits for the state its assertion reads, and gives up after a bound so a silent app still fails rather than hangs.
 const waitFor=async(fn,ms)=>{const t0=Date.now();let last=null;while(Date.now()-t0<ms){last=await read();if(fn(last))return last;await p.waitForTimeout(100);}return last;};
 // side 1: nothing is playing at all - the sentence the stage already had must stay
 const beforeIdle=await read();
 await press('.car-play');
 // the press has to change something: a hint that was already there is not this press's answer
 const idle=(await waitFor(h=>h.hint!==beforeIdle.hint||h.live!==beforeIdle.live,3000))||await read();
 assert.equal(idle.hint,IDLE,'with nothing playing a press still says so: '+JSON.stringify(idle));
 assert.equal(idle.live,IDLE,'with nothing playing the live region says so too: '+JSON.stringify(idle));
 // wait for the idle sentence to time out on its own, then go on
 for (let i=0;i<40;i++){const h=await read(); if(h.hint!==IDLE) break; await p.waitForTimeout(150);}
 // side 2: the app reports a playing video (what a YouTube video does), no device file
 await p.evaluate(()=>{window.__vpIsPlaying=function(){return true;};});
 // the stage repaints its glyph on its own tick; wait for the glyph rather than for a fixed time, so a loaded box
 // cannot turn this guard red (the same lesson the pool measurements wrote down).
 let yt=await read();
 for (let i=0;i<40 && yt.glyph!=='\u23f8';i++){await p.waitForTimeout(150);yt=await read();}
 assert.equal(yt.yt,true,'this guard needs the app to report a playing video ('+JSON.stringify(yt)+')');
 assert.equal(yt.glyph,'⏸','the stage already knows a video is playing - its glyph says Pause: '+JSON.stringify(yt));
 const beforePress=await read();
 await press('.car-play');
 // wait for the press's own answer, not for any sentence the stage happened to be showing already
 const after=(await waitFor(h=>h.hint!==beforePress.hint||h.live!==beforePress.live,3000))||await read();
 assert.notEqual(after.hint,IDLE,'with a video playing no control may answer "Nothing is playing yet": '+JSON.stringify(after));
 // the live region keeps its last sentence by design, so the check is that this press added nothing to it
 assert.equal(after.live,beforePress.live,'and the live region may not announce it either: '+JSON.stringify({before:beforePress.live,after:after.live}));
 console.log('PASS round 14857: nothing playing still says "'+IDLE+'" and the live region agrees; with the app reporting a playing video the glyph says Pause and a press no longer claims nothing is playing ('+JSON.stringify(after)+')');
}).catch(e=>{console.error(e);process.exitCode=1;});
