const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3381: the feature cards (.r239-card) set their controls to a 40px minimum, but only for buttons -
// the links, inputs and selects that share the same .chip styling kept the base 48px. A card that puts a
// link chip beside a button chip (Open from any page) drew a 48px button next to a 40px one, and every
// chip stood 4-8px above the input in its own row. Every chip in these cards now follows the family's
// 40px control height, so the rows are level.
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(600);
const r=await p.evaluate(()=>{
 for(const d of document.querySelectorAll('.r239-card'))if(d.tagName==='DETAILS')d.open=true;
 const short=[],uneven=[];
 for(const card of document.querySelectorAll('.r239-card')){
  const chips=[...card.querySelectorAll('.chip')].filter(c=>{const s=getComputedStyle(c);const b=c.getBoundingClientRect();return s.display!=='none'&&!c.hidden&&b.width>0;});
  for(const c of chips){const h=+c.getBoundingClientRect().height.toFixed(1);if(h<40)short.push((c.id||c.tagName)+' '+h);}
  const byParent=new Map();
  for(const c of chips){const p=c.parentElement;if(!byParent.has(p))byParent.set(p,[]);byParent.get(p).push(c);}
  for(const [p,list] of byParent){
   if(list.length<2)continue;
   const hs=list.map(c=>+c.getBoundingClientRect().height.toFixed(1));
   if(Math.max(...hs)-Math.min(...hs)>1)uneven.push((p.className||p.tagName)+': '+list.map((c,i)=>(c.id||c.tagName)+'='+hs[i]).join(' '));
  }
 }
 return {short,uneven,cards:document.querySelectorAll('.r239-card').length};
});
assert.deepEqual(r.uneven,[],'chips that share a row are the same height ('+r.uneven.join(' | ')+')');
assert.deepEqual(r.short,[],'every chip in a feature card is at least 40px tall, like the card controls beside it ('+r.short.slice(0,6).join(', ')+' and '+(r.short.length-6)+' more)');
assert.ok(r.cards>20,'the audit reaches the feature cards ('+r.cards+')');
assert.deepEqual(errors,[]);
console.log('PASS '+r.cards+' feature cards: every chip is at least 40px tall and chips sharing a row are level');
});
