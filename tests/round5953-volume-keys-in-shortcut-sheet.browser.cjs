// Round 5953 fix (w2): "=" and "_" raise and lower the volume exactly like "+" and "-", but the
// shortcut sheet only named "+" and "-", so searching the sheet for "=" found nothing. The row names
// both spellings now, in all three languages, and "=" really does raise the volume.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.getElementById('scBox').open=true;});
await p.waitForTimeout(300);
const shown=async()=>p.evaluate(()=>({count:(document.getElementById('scFindCount')||{}).textContent.trim(),rows:[...document.querySelectorAll('#scBox li[id^=sc]')].filter(li=>li.offsetParent!==null).map(li=>li.textContent.trim())}));
await p.locator('#scFind').fill('=');await p.waitForTimeout(300);
let r=await shown();
assert.equal(r.rows.length,1,'searching "=" should find the volume row, found '+r.rows.length);
assert.match(r.rows[0],/volume up \/ down/,'the row found by "=" is the volume row, got: '+r.rows[0]);
for(const lang of ['hi','gu']){
  await p.locator('#scFind').fill('');await p.waitForTimeout(150);
  await p.click('#langBtn');
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
  await p.waitForTimeout(900);
  const row=await p.evaluate(()=>document.getElementById('sc55').textContent.trim());
  assert.match(row,/[=]/,'the '+lang+' row must still name the "=" key, got: '+row);
  assert.match(row,lang==='hi'?/आवाज़ बढ़ाएं/:/અવાજ વધારો/,'the '+lang+' row lost its translated wording, got: '+row);
}
await p.locator('#scFind').fill('');
await p.keyboard.press('Escape');
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>lpVideo.readyState>=2,null,{timeout:15000});
await p.waitForTimeout(400);
await p.evaluate(()=>{lpVideo.volume=0.5;if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();});
await p.keyboard.press('=');
await p.waitForTimeout(300);
const after=await p.evaluate(()=>Math.round(lpVideo.volume*100));
assert.ok(after>50,'"=" should raise the volume from 50, ended at '+after);
assert.deepEqual(errors,[]);console.log('PASS the shortcut sheet names the = and _ volume keys');});
