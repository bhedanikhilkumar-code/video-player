const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const info=await p.evaluate(()=>{window.__so={};return ['lpSortBtn','lpSizeBtn','lpDateBtn'].map(id=>{var b=document.getElementById(id);b.addEventListener('click',()=>{window.__so[id]=(window.__so[id]||0)+1});return !!b.offsetParent&&!b.disabled&&!b.hidden})});
for(const [k,i] of [['%',0],['^',1],['&',2]]){await p.keyboard.press(k);await p.waitForTimeout(200);}
const got=await p.evaluate(()=>window.__so);
const ids=['lpSortBtn','lpSizeBtn','lpDateBtn'];
ids.forEach((id,i)=>assert.equal(got[id]||0,info[i]?1:0,id+JSON.stringify(info)));
assert.ok(info.some(Boolean),'at least one sort button is usable '+JSON.stringify(info));
assert.deepEqual(errors,[]);console.log('PASS percent, caret and ampersand click the sort buttons',JSON.stringify(info));});
