// Round 6057 fix (w2): the shortcut sheet put the focus on its Close button, which sits after the
// list inside the scrolling card, so the browser scrolled the card to its end and the sheet opened on
// the last rows - the first keys (Space, arrows, J/L) were above the fold and never seen. The card
// takes the focus now, so the sheet opens at the top and one Tab reaches Close.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.setViewportSize({width:320,height:568});
await p.keyboard.press('?');
await p.waitForTimeout(700);
const state=()=>p.evaluate(()=>{
  const card=document.querySelector('#scHelpOverlay .sc-help-card');
  if(!card) return {err:'no sheet'};
  const first=card.querySelector('li'); const fr=first?first.getBoundingClientRect():null; const cr=card.getBoundingClientRect();
  return {scrollTop:Math.round(card.scrollTop),scrollH:card.scrollHeight,clientH:card.clientHeight,
    firstVisible:!!fr&&fr.top>=cr.top-2&&fr.bottom<=cr.bottom+2,
    activeIn:!!(document.activeElement&&card.contains(document.activeElement))||document.activeElement===card};
});
let s=await state();
assert.equal(s.scrollTop,0,'the sheet opens at the top, got scrollTop '+s.scrollTop);
assert.equal(s.firstVisible,true,'the first row is on screen when the sheet opens');
assert.equal(s.activeIn,true,'the focus lands inside the sheet');
await p.keyboard.press('Tab');
assert.equal(await p.evaluate(()=>document.activeElement&&document.activeElement.id),'scSheetFind','one Tab reaches the sheet find box (added in round 6061)');
await p.keyboard.press('Tab');
assert.equal(await p.evaluate(()=>document.activeElement&&document.activeElement.id),'scHelpClose','and one more reaches Close');
await p.keyboard.press('Enter');
await p.waitForTimeout(300);
assert.equal(await p.evaluate(()=>!!document.getElementById('scHelpOverlay')),false,'Enter on Close closes the sheet');
assert.deepEqual(errors,[]);console.log('PASS the shortcut sheet opens at the top with the focus inside it and Close one Tab away');});
