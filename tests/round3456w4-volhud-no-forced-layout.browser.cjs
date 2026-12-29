const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3456: the volume pill's show handler called placeHud() before it looked at the value, and
// placeHud reads the feature band's box - a forced layout of the whole document. Every mutation the
// page made to #volLabel or #muteBtn paid for it, and a language repaint makes thousands: 76ms and
// 214-245ms a call in the round 443 heavy state. The handler now reads the value first and returns
// when nothing changed, and it coalesces to one pass per frame.
await p.setViewportSize({width:390,height:844});
await p.waitForTimeout(700);
// Arm the pill the way a real reader does (its first pointerdown or keydown).
await p.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Shift',bubbles:true})));
const burst=await p.evaluate(async()=>{
 const band=document.querySelector('.feat-nav');
 let reads=0,readMs=0;
 const orig=Element.prototype.getBoundingClientRect;
 Element.prototype.getBoundingClientRect=function(){ if(this===band){reads++;const t=performance.now();const r=orig.call(this);readMs+=performance.now()-t;return r;} return orig.call(this); };
 const lab=document.getElementById('volLabel');
 const t0=performance.now();
 const N=60;
 for(let i=0;i<N;i++){
  // Same visible value every time: nothing for the pill to announce.
  lab.textContent=lab.textContent;
  await new Promise(r=>setTimeout(r,0));
 }
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 const ms=performance.now()-t0;
 Element.prototype.getBoundingClientRect=orig;
 return {reads,ms:Math.round(ms),readMs:Math.round(readMs),N};
});
assert.ok(burst.reads<=2,'the band box was read '+burst.reads+' times for '+burst.N+' mutations that changed nothing visible; at most one read per frame is allowed');
// A real change still places the pill under the band and shows the value.
const real=await p.evaluate(async()=>{
 const band=document.querySelector('.feat-nav'),hud=document.getElementById('volHud');
 const vol=document.getElementById('vol');
 if(vol){vol.value='40';vol.dispatchEvent(new Event('input',{bubbles:true}));}
 document.getElementById('volLabel').textContent='40%';
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 await new Promise(r=>setTimeout(r,120));
 const br=band.getBoundingClientRect(),hr=hud.getBoundingClientRect();
 return {on:hud.classList.contains('on'),top:Math.round(hr.top),expect:Math.round(br.bottom+8),bandTop:Math.round(br.top),pct:(hud.querySelector('.vh-pct')||{}).textContent};
});
assert.equal(real.on,true,'a real volume change still shows the pill');
if(real.bandTop<=10)assert.ok(Math.abs(real.top-real.expect)<=1,'the pill sits under the band ('+real.top+' against '+real.expect+')');
assert.match(String(real.pct),/40/,'the pill still shows the new value, not a stale one: '+real.pct);
assert.deepEqual(errors,[]);
console.log('PASS: '+burst.N+' no-op mutations on the volume label read the band box '+burst.reads+' times ('+burst.ms+'ms for the burst, '+burst.readMs+'ms inside those reads), and a real change still places and fills the pill ('+real.top+'px, "'+real.pct+'").');
});
