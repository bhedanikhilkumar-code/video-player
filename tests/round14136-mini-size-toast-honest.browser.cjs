const assert=require('node:assert/strict');
// Round 14136 (worker 8): the mini player size control tells the truth about what it just did.
//
// #miniSizeBtn304 cycles standard -> large -> compact. Two ways it lied, both measured on the fixed tree at 320x568
// (screenshots /downloads/dock-size-320-standard.png and /downloads/dock-size-320-compact.png):
//   (a) the first tap stored "lg" and raised the toast "Mini player size: Large" while the dock stayed at the same
//       398px - standard and large are both capped at 70dvh (index.html:2688-2691), so on a 568px-tall screen the
//       large step cannot be taller than standard and the tap changed nothing on screen;
//   (b) two taps inside a second left the toast naming the previous size: measured dock lg / toast "Large",
//       dock cmp / toast "Large", dock std / toast "Compact", dock lg / toast "Compact". The click handler calls
//       toast(...) with no kind (app-1 bundle, offset 5252361) and the shared toast() queues a note of another kind
//       behind the one on screen (offset 451887, round 9281), so the size note reads one press late.
//
// This pins the outcome, not the mechanism: at 320x568 a size tap must change the dock, and after two quick taps the
// toast must name the size the dock actually has.
require('./round445-harness.cjs')(async({p,origin})=>{
 await p.setViewportSize({width:320,height:568});
 await p.addInitScript(()=>{localStorage.setItem('vp-library.v1',JSON.stringify({queue:[{id:'dQw4w9WgXcQ',title:'Video One'},{id:'9bZkp7q19f0',title:'Video Two'},{id:'kJQP7kiw5Fk',title:'Video Three'}],later:[],favourites:[],history:[]}));});
 await p.goto(origin+'/?cb=14136-t&url=https://youtu.be/dQw4w9WgXcQ');
 await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(2500);
 await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,2400);});await p.waitForTimeout(1200);
 const read=()=>p.evaluate(()=>{
  const d=document.getElementById('playerDock'),t=document.getElementById('vpToast');
  const cls=d?d.className:'',r=d?d.getBoundingClientRect():null;
  const size=cls.includes('mini-cmp455')?'Compact':cls.includes('mini-lg304')?'Large':'Standard';
  return {docked:!!d&&cls.includes('is-mini'),h:r?Math.round(r.height*100)/100:0,cls,size,
   toast:t?(t.textContent||'').trim().replace(/\s+/g,' '):'',shown:!!t&&t.classList.contains('show')};
 });
 const start=await read();
 assert.equal(start.docked,true,'the mini player docks on scroll, got class "'+start.cls+'"');
 const chip=await p.locator('#miniSizeBtn304');
 await chip.click();
 // w8-guardrepair-sleep: a fixed 350 ms is not a wait. The dock repaints after the tap, and on a loaded box the sleep
 // ended before the paint, so the guard called a working chip a dead one. Wait for the height to move, bounded.
 await p.waitForFunction((h)=>Math.abs(document.getElementById('playerDock').getBoundingClientRect().height-h)>0.5,start.h,{polling:100,timeout:8000}).catch(()=>{});
 const one=await read();
 assert.ok(Math.abs(one.h-start.h)>0.5,'at 320x568 one tap on the size chip must change the dock: standard '+start.h+'px -> '+one.h+'px ('+one.size+'), and the toast said "'+one.toast+'" - a tap that stores a new size and paints nothing is the defect');
 await chip.click();await p.waitForTimeout(350);
 const two=await read();
 const named=(two.toast||'').replace(/^Mini player size:\s*/i,'').trim();
 assert.equal(named,two.size,'two taps inside a second: the toast must name the size the dock has now ('+two.size+' at '+two.h+'px, class "'+two.cls+'"), got "'+two.toast+'"');
 console.log('PASS round 14136: the size chip changes the dock and the toast names the size it reached (standard '+start.h+'px -> '+one.size+' '+one.h+'px -> '+two.size+' '+two.h+'px, toast "'+two.toast+'")');
}).catch(e=>{console.error(e);process.exitCode=1;});
