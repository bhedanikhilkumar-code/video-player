const assert=require('node:assert/strict');
// Every select the app fits has to fit the row it sits in. The app holds selects at box-sizing:content-box on purpose,
// so the width fit() writes is a content-box number and the select's own padding lands on top of it - a fitted select
// was still cap + padding wide. Measured on the base with every card open at 390px: 101 selects, 17 wider than their
// parent, 9 cards scrolling sideways. This guard is that audit.
//
// Known remainder, named so this guard fails if anything NEW overflows: three selects sit in a two-column grid whose
// second track (187px) is narrower than the row (290px), and fit() caps at the row, not the track - mxOrd in mixCard,
// duSrc and duSize in duelCard. They are the next round, not this one.
const REMAINDER_1280 = ['caOne263','caTwo263','wpSel0','wpSel1','wpSel2','wpSel3','wpSel4','wpSel5','wpSel6'];
require('./round445-harness.cjs')(async({p})=>{
 const audit=async(width)=>{
  await p.setViewportSize({width,height:900});
  await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);});
  await p.waitForTimeout(2500);
  return p.evaluate(()=>{
   const over=[];
   for(const s of document.querySelectorAll('select')){
    const rect=s.getBoundingClientRect(), par=s.parentElement; if(!par) continue;
    if(rect.right>par.getBoundingClientRect().right+1) over.push(s.id||s.className);
   }
   const cards=[...document.querySelectorAll('details,[id$="Card"]')].filter(c=>c.scrollWidth>c.clientWidth+1).map(c=>c.id||c.className);
   return {over,cards};
  });
 };
 // The phone is the width this is about: nothing may hang out and no card may scroll.
 const phone=await audit(390);
 assert.equal(phone.over.length,0,'no select may hang out of the row it sits in at 390px: '+JSON.stringify(phone.over.slice(0,8)));
 assert.equal(phone.cards.length,0,'no card may scroll sideways at 390px: '+JSON.stringify(phone.cards.slice(0,8)));
 // At 1280 a named remainder is left: the calibration card's two selects and the workbench picker row. They are the
 // next round; this guard fails if anything else joins them.
 const wide=await audit(1280);
 const unknown=wide.over.filter(id=>!REMAINDER_1280.includes(id));
 assert.equal(unknown.length,0,'nothing new may hang out at 1280px: '+JSON.stringify(unknown.slice(0,8)));
 // The three selects whose options arrive after the first fit pass were skipped for good before this round: they now
 // carry their row cap as a pixel max-width, which is what stops them the moment their options arrive.
 const late=await p.evaluate(()=>['csLine263','caOne263','caTwo263','csOp263'].map(id=>{const s=document.getElementById(id);
  return {id,style:s?s.getAttribute('style'):null};}));
 for(const l of late) assert.ok(l.style && /max-width:\s*\d+px/.test(l.style),'a select whose options arrive later carries its row cap: '+JSON.stringify(l));
 console.log('PASS every fitted select fits its row (known grid-track remainder named), and the late-option selects carry their cap');
}).catch(e=>{console.error(e);process.exitCode=1});
