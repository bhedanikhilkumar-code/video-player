// The shortcut sheet's copy chips were added without translation rows, so T() fell back to English.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.getElementById('scBox').open=true;});
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:20000});
await p.waitForTimeout(900);
const keys=['Copy the keyboard shortcut list as text','Copy the list','Copy the shortcut list','Copy the matching rows','Could not copy the list. Select it and copy it yourself.','There is no shortcut list to copy.','Showing {n} of {t} shortcuts.'];
const got=await p.evaluate((ks)=>ks.map(k=>window.T(k)),keys);
keys.forEach((k,i)=>{ assert.notEqual(got[i],k,'this key still falls back to English: '+k); assert.match(got[i],/[\u0900-\u097F\u0A80-\u0AFF]/,'translated text expected for: '+k+' got: '+got[i]); });
await p.locator('#scFind').fill('30');
await p.waitForTimeout(400);
const count=await p.evaluate(()=>document.getElementById('scFindCount').textContent.trim());
assert.match(count,/शॉर्टकट दिख रहे हैं|શોર્ટકટ દેખાય છે/,'the count line on screen is translated, got: '+count);
assert.deepEqual(errors,[]);console.log('PASS the shortcut copy strings are translated');});
