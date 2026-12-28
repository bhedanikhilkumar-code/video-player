const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.keyboard.press('Control+k');
await p.waitForSelector('#vpPal[open]');
await p.waitForTimeout(600);
const r=await p.evaluate(()=>{
 const list=document.getElementById('vpPalList');
 const rows=[...list.querySelectorAll('.vp-pal-item')];
 const groups=[...list.querySelectorAll('[role="group"]')];
 const loose=rows.filter(x=>!x.closest('[role="group"]')).length;
 return {rows:rows.length,groups:groups.length,loose,
  names:groups.map(g=>({label:g.getAttribute('aria-label'),caption:(g.querySelector('.vp-pal-grp')||{}).textContent||'',
   captionHidden:(g.querySelector('.vp-pal-grp')||{getAttribute:()=>null}).getAttribute('aria-hidden'),
   rows:g.querySelectorAll('.vp-pal-item').length}))};
});
assert.ok(r.rows>=5,'the palette lists results ('+r.rows+')');
assert.equal(r.loose,0,'every result sits inside a group, not loose in the listbox ('+r.loose+' loose)');
assert.ok(r.groups>=2,'the results are split into groups ('+r.groups+')');
r.names.forEach(g=>{
 assert.ok(g.label&&g.label.trim(),'each group has an accessible name ('+JSON.stringify(g)+')');
 // Round 9107: the caption carries the group name and then a line of its own - round 8412's "Takes you to the control."
 // under Features, round 8992's reason under a hidden pin - so the name is what the caption starts with, not all of it.
 // This assertion has been red since 8412 added that line, which is how it was found.
 assert.ok(g.caption.indexOf(g.label)===0,'the group name is the caption people see ('+JSON.stringify(g)+')');
 assert.equal(g.captionHidden,'true','and the caption is not read a second time ('+g.captionHidden+')');
 assert.ok(g.rows>0,'the group holds its rows ('+g.rows+')');
});
const first=await p.evaluate(()=>document.getElementById('vpPalIn').getAttribute('aria-activedescendant'));
for(let i=0;i<4;i++){await p.keyboard.press('ArrowDown');await p.waitForTimeout(60);}
const moved=await p.evaluate(()=>document.getElementById('vpPalIn').getAttribute('aria-activedescendant'));
assert.notEqual(moved,first,'ArrowDown still moves through the grouped rows ('+first+' -> '+moved+')');
const act=await p.evaluate(()=>{const el=document.getElementById(document.getElementById('vpPalIn').getAttribute('aria-activedescendant'));
 return el?{role:el.getAttribute('role'),inGroup:!!el.closest('[role="group"]'),label:(el.textContent||'').trim().slice(0,20)}:null;});
assert.ok(act&&act.role==='option'&&act.inGroup,'the active descendant is still an option inside a group ('+JSON.stringify(act)+')');
const path3343=require('node:path'),fs3343=require('node:fs');
const AXEPATH3343=path3343.join(__dirname,'vendor','axe.min.js');
if(!fs3343.existsSync(AXEPATH3343)){console.log('SKIP axe is not vendored at '+AXEPATH3343+' - run the test where tests/vendor/axe.min.js exists');process.exit(0);}
await p.addScriptTag({path:AXEPATH3343});
const v=await p.evaluate(async()=>{const o=await window.axe.run(document.getElementById('vpPal'),{resultTypes:['violations']});
 return o.violations.map(x=>({id:x.id,n:x.nodes.length,t:x.nodes.slice(0,2).map(n=>n.target.join(' '))}));});
assert.deepEqual(v,[],'axe is still clean on the grouped listbox ('+JSON.stringify(v)+')');
assert.deepEqual(errors,[]);
console.log('PASS palette results are real groups with names ('+JSON.stringify(r.names.map(g=>g.label+':'+g.rows))+')');
});
