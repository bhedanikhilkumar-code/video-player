const assert=require('node:assert/strict');const fs=require('node:fs');require('./round538-harness.cjs')(async({p,errors})=>{
const path3338=require('node:path');
const AXEPATH3338=path3338.join(__dirname,'vendor','axe.min.js');
if(!fs.existsSync(AXEPATH3338)){console.log('SKIP axe is not vendored at '+AXEPATH3338+' - run the test where tests/vendor/axe.min.js exists');process.exit(0);}
const AXE=fs.readFileSync(AXEPATH3338,'utf8');
await p.keyboard.press('Control+k');
await p.waitForSelector('#vpPal[open]');
await p.waitForTimeout(600);
await p.addScriptTag({content:AXE});
const audit=()=>p.evaluate(async()=>{
 const dlg=document.getElementById('vpPal');
 const r=await axe.run(dlg,{runOnly:{type:'rule',values:['nested-interactive']},resultTypes:['violations']});
 const pins=[...dlg.querySelectorAll('.vp-pal-pin')];
 return {violations:r.violations.map(v=>({id:v.id,count:v.nodes.length})),
  pins:pins.length,focusable:pins.filter(x=>x.tabIndex>=0).length};
});
const before=await audit();
assert.ok(before.pins>=3,'the palette rows carry pins ('+before.pins+')');
assert.equal(before.violations.length,0,'the result list has no nested interactive controls ('+JSON.stringify(before.violations)+')');
assert.equal(before.focusable,0,'the pins inside the options are not extra Tab stops ('+before.focusable+')');
const state=()=>p.evaluate(()=>{const row=document.querySelector('#vpPalList .vp-pal-item');const pin=row.querySelector('.vp-pal-pin');
 return {glyph:pin.textContent,label:row.getAttribute('aria-label')||''};});
const before2=await state();
await p.evaluate(()=>document.querySelector('#vpPalList .vp-pal-pin').click());
await p.waitForTimeout(400);
const afterClick=await state();
assert.notEqual(before2.glyph,afterClick.glyph,'clicking the pin still toggles it ('+JSON.stringify([before2,afterClick])+')');
assert.ok(/Pinned/.test(afterClick.label),'the pinned state reaches the row name ('+afterClick.label+')');
await p.waitForTimeout(400);
await p.keyboard.press('Shift+Enter');
await p.waitForTimeout(500);
const afterKey=await state();
assert.notEqual(afterClick.glyph,afterKey.glyph,'Shift+Enter still pins the highlighted result ('+afterClick.glyph+' -> '+afterKey.glyph+')');
assert.deepEqual(errors,[]);
console.log('PASS no nested interactive controls in the result list; pin click and Shift+Enter both still work');
});
