const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3457: the volume pill placed itself once, when it appeared, and never again - so scrolling the
// feature band into or out of its sticky spot while the pill was on screen left the pill sitting where
// the band used to be. It now follows the band while it is visible, and a scroll costs no layout while
// it is hidden.
await p.setViewportSize({width:390,height:844});
await p.waitForTimeout(700);
await p.evaluate(()=>window.scrollTo(0,0));
await p.waitForTimeout(200);
await p.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Shift',bubbles:true})));
// Show the pill at the top of the page, where the band is not stuck to the top yet.
const shown=await p.evaluate(async()=>{
 const vol=document.getElementById('vol');
 if(vol){vol.value='40';vol.dispatchEvent(new Event('input',{bubbles:true}));}
 document.getElementById('volLabel').textContent='40%';
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 const band=document.querySelector('.feat-nav'),hud=document.getElementById('volHud');
 return {on:hud.classList.contains('on'),bandTop:Math.round(band.getBoundingClientRect().top),styleTop:hud.style.top};
});
assert.equal(shown.on,true,'the pill is up after a volume change');
assert.ok(shown.bandTop>10,'the band starts away from the top, so it is not stuck yet (top '+shown.bandTop+')');
// Scroll it into its sticky spot while the pill is still up: the pill has to move with it.
const moved=await p.evaluate(async()=>{
 window.scrollTo(0,2000);
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 await new Promise(r=>setTimeout(r,80));
 const band=document.querySelector('.feat-nav'),hud=document.getElementById('volHud');
 const br=band.getBoundingClientRect(),hr=hud.getBoundingClientRect();
 return {on:hud.classList.contains('on'),bandTop:Math.round(br.top),bandBottom:Math.round(br.bottom),
  styleTop:hud.style.top,pillTop:Math.round(hr.top),expect:Math.round(br.bottom+8)};
});
assert.equal(moved.on,true,'the pill is still up while it is being scrolled with the band');
assert.ok(moved.bandTop<=10,'the band is now stuck to the top (top '+moved.bandTop+')');
assert.equal(moved.styleTop,moved.expect+'px','the pill did not follow the band: its top is "'+moved.styleTop+'" and the band now ends at '+moved.bandBottom);
assert.ok(Math.abs(moved.pillTop-moved.expect)<=1,'the pill is painted at '+moved.pillTop+'px instead of just under the band at '+moved.expect+'px');
// While the pill is hidden, a scroll must not touch its placement at all: no style write, no band read
// from this script. The style setter is shadowed on the element so any write is counted.
await p.waitForTimeout(1400);
const idle=await p.evaluate(async()=>{
 const hud=document.getElementById('volHud');
 if(hud.classList.contains('on'))return {skipped:true};
 let writes=0;const real=Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype,'top');
 Object.defineProperty(hud.style,'top',{configurable:true,get(){return real&&real.get?real.get.call(this):'';},set(){writes++;}});
 for(let i=1;i<=15;i++){window.scrollTo(0,2000-i*40);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));}
 delete hud.style.top;
 return {writes};
});
assert.ok(idle.skipped!==true,'the pill was still showing when the idle check ran');
assert.equal(idle.writes,0,'scrolling with the pill hidden wrote its position '+idle.writes+' times; a hidden pill must cost nothing');
assert.deepEqual(errors,[]);
console.log('PASS: the pill follows the band when it sticks ('+moved.pillTop+'px, band ends '+moved.bandBottom+'px) and scrolling with the pill hidden wrote its position '+idle.writes+' times.');
});
