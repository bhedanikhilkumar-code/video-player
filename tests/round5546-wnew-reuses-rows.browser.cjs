const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// The What's new card is re-rendered on every staggered announcement. Before this change
// each render rebuilt all ten rows (and the fold), so a burst of announcements threw away
// and recreated hundreds of buttons. An announcement that adds one entry must now reuse
// the rows that are still on the card: only the new row may be created.
await p.waitForFunction(()=>document.querySelectorAll('#whatsNewList .wnew-item').length>0,null,{timeout:15000});
const out=await p.evaluate(async()=>{
 const ul=document.getElementById('whatsNewList');
 const before=[...ul.querySelectorAll('.wnew-item')].map(b=>b.querySelector('.wnew-name').textContent);
 const keeper=ul.children[3];                     // a row that stays on the card
 const keeperName=keeper.querySelector('.wnew-name').textContent;
 let added=0,removed=0;
 const mo=new MutationObserver(m=>{for(const r of m){added+=r.addedNodes.length;removed+=r.removedNodes.length;}});
 mo.observe(ul,{childList:true});
 window.__vpWnew283('Round 5546 reuse probe','#whatsNewCard');
 await new Promise(r=>setTimeout(r,80));
 mo.disconnect();
 const rows=[...ul.children];
 const after=rows.map(li=>li.querySelector('.wnew-name').textContent);
 const keptNow=rows.indexOf(keeper);
 return {added,removed,before,after,keeperName,keptNow,rows:rows.length,
   same:rows[keptNow]===keeper,
   labels:rows.every(li=>{const b=li.querySelector('.wnew-item');return b.getAttribute('aria-label')===b.querySelector('.wnew-name').textContent+' - Jump to it';}),
   badges:rows.every(li=>!!li.querySelector('.wnew-badge'))};
});
assert.equal(out.rows,10,'the card still shows ten rows ('+JSON.stringify(out.after)+')');
assert.equal(out.after[0],'Round 5546 reuse probe','the announced entry is on top');
assert.deepEqual(out.after.slice(1,10),out.before.slice(0,9),'the previous rows keep their order under the new one');
assert.ok(out.same,'a row that stays on the card is the same element, not a rebuilt copy (was at index 3, now '+out.keptNow+')');
assert.ok(out.added<=2,'one announcement added '+out.added+' nodes to the card, not a rebuilt list of ten rows');
assert.ok(out.removed<=2,'one announcement removed '+out.removed+' nodes from the card');
assert.ok(out.labels,'reused rows keep their accessible names');
assert.ok(out.badges,'reused rows keep their New badge');
assert.deepEqual(errors,[]);
console.log('PASS What is new reuses its rows instead of rebuilding all ten on every announcement');
});
