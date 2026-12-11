// Round 6065 fix (w2): the sheet counts its one "Your own keys" line as a single shortcut, while the
// panel counts each key the reader bound. With two own keys the same list read "59 of 59" in the
// panel and "58 of 58" in the sheet. Both count the reader's keys now.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const arm=async(act,key)=>{await p.evaluate(a=>{const s=document.getElementById('xkAct280');s.value=a;document.getElementById('xkSet280').click();},act);await p.waitForTimeout(250);await p.keyboard.press(key);await p.waitForTimeout(300);};
await arm('mute','!');await arm('play','#');
const own=await p.evaluate(()=>document.getElementById('xkList280').children.length);
assert.equal(own,2,'two keys are bound for this check, got '+own);
const q=async(box)=>{await p.evaluate(v=>{const i=document.getElementById(v);i.value='e';i.dispatchEvent(new Event('input',{bubbles:true}));},box);await p.waitForTimeout(300);};
await p.evaluate(()=>document.getElementById('help').classList.remove('sec-collapsed'));
await q('scFind');
const panel=await p.evaluate(()=>document.getElementById('scFindCount').textContent.trim());
await p.keyboard.press('?');
await p.waitForSelector('#scHelpOverlay',{timeout:8000});
await q('scSheetFind');
const sheet=await p.evaluate(()=>document.getElementById('scSheetFindCount').textContent.trim());
assert.equal(sheet,panel,'the sheet and the panel say the same count for the same list, got "'+sheet+'" and "'+panel+'"');
assert.match(sheet,/of 59 shortcuts\.$/,'57 rows plus the two bound keys is 59, got: '+sheet);
// and with a word that matches no bound key, the own line goes away and the total is the 57 rows
await q('scSheetFind');
await p.evaluate(()=>{const i=document.getElementById('scSheetFind');i.value='Ctrl+K';i.dispatchEvent(new Event('input',{bubbles:true}));});
await p.waitForTimeout(300);
const narrow=await p.evaluate(()=>({count:document.getElementById('scSheetFindCount').textContent.trim(),ownHidden:(document.getElementById('scOwnKeys5915')||{}).hidden}));
const panelNarrow=await p.evaluate(()=>{const i=document.getElementById('scFind');i.value='Ctrl+K';i.dispatchEvent(new Event('input',{bubbles:true}));return document.getElementById('scFindCount').textContent.trim();});
assert.match(narrow.count,/^Showing 1 of 59 shortcuts\.$/,'a word that matches one row still counts the reader\'s keys in the total, as the panel does, got: '+narrow.count);
assert.equal(narrow.count,panelNarrow,'and the panel says the same, got "'+panelNarrow+'"');
assert.equal(narrow.ownHidden,true,'and the own-keys line is not shown');
assert.deepEqual(errors,[]);console.log('PASS the sheet counts the reader\'s own keys the way the panel does');});
