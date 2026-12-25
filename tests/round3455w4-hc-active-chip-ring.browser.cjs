const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3455: high contrast hides the moving glass pill, because its gradient, glow and blur do not
// survive the mode - and that left the current section marked only by a slightly darker, slightly
// bolder label than its neighbours. The active chip now carries a solid inset ring instead, so the
// current section is still obvious with the pill gone. The ring is inset, so it must add no layout:
// the chip measures the same with the ring as it does with the ring switched off.
await p.setViewportSize({width:390,height:844});
await p.waitForTimeout(600);
await p.evaluate(()=>window.scrollTo(0,6000));
await p.waitForTimeout(900);
const read=()=>p.evaluate(()=>{
 const band=document.getElementById('featBand'),pill=band.querySelector('.fx-nav-pill');
 const act=band.querySelector('.feat.active');
 const other=[...band.querySelectorAll('.feat')].find(c=>!c.classList.contains('active'));
 if(!act||!other)return {missing:true};
 const ca=getComputedStyle(act),co=getComputedStyle(other);
 const ar=act.getBoundingClientRect(),orr=other.getBoundingClientRect();
 return {pill:getComputedStyle(pill).display,actShadow:ca.boxShadow,otherShadow:co.boxShadow,
  actRing:ca.boxShadow!=='none',otherRing:co.boxShadow!=='none',
  act:[Math.round(ar.left),Math.round(ar.top),Math.round(ar.width),Math.round(ar.height)],
  other:[Math.round(orr.left),Math.round(orr.top),Math.round(orr.width),Math.round(orr.height)],
  actTxt:act.textContent.trim().slice(0,10),otherTxt:other.textContent.trim().slice(0,10)};});
for(const theme of ['light','dark']){
await p.evaluate(t=>{document.documentElement.dataset.theme=t;document.documentElement.classList.add('high-contrast');},theme);
await p.waitForTimeout(600);
const withRing=await read();
assert.equal(withRing.pill,'none','the mode still hides the decorative glass pill');
assert.equal(withRing.actRing,true,theme+' theme: the active chip ('+withRing.actTxt+') carries no ring in high contrast: box-shadow is '+withRing.actShadow);
assert.ok(/inset/.test(withRing.actShadow),'the ring is drawn inside the chip so it cannot overlap a neighbour: '+withRing.actShadow);
assert.equal(withRing.otherRing,false,'a neighbouring chip ('+withRing.otherTxt+') must not look active: '+withRing.otherShadow);
// Same page, ring switched off: the ring must not have moved or resized anything.
const tag=await p.addStyleTag({content:'html.high-contrast .feat-nav.fx-nav-ready .feat.active{box-shadow:none!important}'});
await p.waitForTimeout(250);
const noRing=await read();
assert.equal(noRing.actRing,false,'the counter-rule removed the ring for the comparison');
assert.deepEqual(withRing.act,noRing.act,'the ring changes the active chip box ('+withRing.act+' against '+noRing.act+')');
assert.deepEqual(withRing.other,noRing.other,'the ring changes its neighbour box');
await tag.evaluate(e=>e.remove());
}
assert.deepEqual(errors,[]);
console.log('PASS: with the glass pill hidden in high contrast the active chip carries a solid inset ring in both the light and the dark theme, its neighbours do not, and the ring adds no layout.');
});
