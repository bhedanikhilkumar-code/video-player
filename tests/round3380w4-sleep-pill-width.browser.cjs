const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3380: the floating sleep-timer pill is fixed with left:50%, so its shrink-to-fit width was
// measured against the half of the viewport to the right of that 50% line. The countdown label was
// squeezed into its min-content column and broke into six lines, leaving a 210x100 tower on every
// phone width. Give it a real width (max-content, capped to the viewport) so the countdown reads as
// one line where there is room and two at 320px.
const measure=async(w)=>{
 await p.setViewportSize({width:w,height:640});
 await p.evaluate(()=>window.scrollTo(0,0));
 await p.waitForTimeout(350);
 await p.evaluate(()=>{const o=document.querySelector('#sleepChips [data-value="0"]');if(o)o.click();});
 await p.waitForTimeout(200);
 await p.evaluate(()=>{const b=document.querySelector('#sleepChips [data-value="10"]');if(b)b.click();});
 await p.waitForTimeout(650);
 const m=await p.evaluate(()=>{
  const pl=document.getElementById('sleepPill'),go=document.getElementById('sleepPillGo');
  const r=pl.getBoundingClientRect();
  const label=go.querySelector('span:last-child');
  const rng=document.createRange();rng.selectNodeContents(label);
  const lines=new Set([...rng.getClientRects()].map(x=>Math.round(x.top/3))).size;
  return {x:+r.x.toFixed(1),right:+(r.right).toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),lines,vw:innerWidth,shown:pl.classList.contains('show')};
 });
 await p.evaluate(()=>{const o=document.querySelector('#sleepChips [data-value="0"]');if(o)o.click();});
 await p.waitForTimeout(250);
 return m;
};
const a=await measure(320);
assert.ok(a.shown,'the pill is showing while a timer runs');
assert.ok(a.lines<=2,'the countdown reads in two lines at most on a 320px phone (it takes '+a.lines+')');
assert.ok(a.h<=72,'the pill stays compact at 320px (it is '+a.h+'px tall)');
assert.ok(a.x>=6&&a.right<=a.vw-6,'the pill sits inside the 320px viewport ('+a.x+'..'+a.right+')');
const b=await measure(390);
assert.ok(b.lines===1,'the countdown reads on one line at 390px (it takes '+b.lines+')');
// Round 9277 (w2, test only): round 9105 set a 44px floor on the pill's own controls, so a pill that reads on one
// line is 44 (thumb) + 2x10 (the pill's own vertical padding) + 2 (border) = 66. This number was 56 from before that
// floor existed, so the guard was red on every tree since - measured 66 on main. It now states the geometry it is
// checking; the pill's padding was not touched to fit it, because the thumb floor is there for a reason.
assert.ok(b.h<=66,'the pill is one line tall at 390px (it is '+b.h+'px)');
assert.ok(b.x>=6&&b.right<=b.vw-6,'the pill sits inside the 390px viewport ('+b.x+'..'+b.right+')');
assert.deepEqual(errors,[]);
console.log('PASS sleep pill countdown: 320px '+a.lines+' line(s) '+a.w+'x'+a.h+', 390px '+b.lines+' line(s) '+b.w+'x'+b.h);
});
