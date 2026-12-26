const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.waitForTimeout(900);
// A select inside a panel that is still collapsed must not be measured at startup.
const before=await p.evaluate(()=>{
 const all=[...document.querySelectorAll('select')];
 const hit=all.find(s=>s.options[s.selectedIndex]&&s.closest('details:not([open])')&&s.closest('details:not([open])').offsetParent!==null);
 return hit?{id:hit.id||'(no id)',w:hit.style.minWidth,detailId:(hit.closest('details')||{}).id||''}:null;
});
assert.ok(before,'the page has a select inside a visible but collapsed panel');
assert.equal(before.w,'','a select in a collapsed panel is not measured at startup ('+JSON.stringify(before)+')');
const opened=await p.evaluate(async(b)=>{
 const d=document.getElementById(b.detailId)||[...document.querySelectorAll('details:not([open])')].find(x=>x.querySelector('select'));
 d.open=true; await new Promise(r=>setTimeout(r,600));
 const s=d.querySelector('select');return {w:s.style.minWidth,open:d.open};
},before);
assert.ok(/^\d+px$/.test(opened.w),'opening the panel fits its selects right then ('+JSON.stringify(opened)+')');
// And a panel revealed some other way (not a details) is fitted when it becomes visible.
const late=await p.evaluate(async()=>{
 const wrap=document.createElement('div');wrap.hidden=true;wrap.id='revealWrap5545';
 const s=document.createElement('select');s.id='revealSel5545';
 const o=document.createElement('option');o.textContent='A long playlist name that needs the room to show';s.appendChild(o);
 wrap.appendChild(s);window.scrollTo(0,0);document.body.prepend(wrap);
 await new Promise(r=>setTimeout(r,600));
 const hiddenW=s.style.minWidth;
 wrap.hidden=false;
 await new Promise(r=>setTimeout(r,700));
 const shownW=s.style.minWidth;s.remove();wrap.remove();
 return {hiddenW,shownW};
});
assert.equal(late.hiddenW,'','a hidden select is not measured while hidden ('+JSON.stringify(late)+')');
assert.ok(/^\d+px$/.test(late.shownW),'a select fitted when its panel becomes visible ('+JSON.stringify(late)+')');
assert.deepEqual(errors,[]);
console.log('PASS selects in collapsed panels are measured when they are revealed, not at startup');
});
