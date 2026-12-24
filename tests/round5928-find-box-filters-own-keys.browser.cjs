// The sheet shows the reader's own keys under the list, but the find box filtered only the list - a
// word matching their own key said "nothing matches" while the key sat right below it.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const own=()=>p.evaluate(()=>Array.prototype.map.call(document.getElementById('xkList280').children,c=>({t:c.textContent.replace(/\s+/g,' ').trim(),h:!!c.hidden})));
 const type=async(q)=>{await p.locator('#scFind').fill(q);await p.waitForTimeout(250);};
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.getElementById('scBox').open=true;});
 await p.waitForTimeout(300);
 await p.evaluate(()=>{const s=document.getElementById('xkAct280');s.value='mute';document.getElementById('xkSet280').click();});
 await p.waitForTimeout(200); await p.keyboard.press('!'); await p.waitForTimeout(400);
 assert.equal((await own()).length,1,'one key of your own is bound');
 await type('mute');
 assert.equal((await own()).filter(c=>!c.h).length,1,'a word that matches your own key keeps it on screen');
 assert.equal(await p.evaluate(()=>document.getElementById('scFindEmpty').hidden),true,'and the list is not called empty');
 await type('zzzznothing');
 assert.equal((await own()).filter(c=>!c.h).length,0,'a word that matches nothing hides your own key too');
 assert.equal(await p.evaluate(()=>document.getElementById('scFindEmpty').hidden),false,'and the empty note is honest');
 // The copy chip follows the screen: a filtered-away key is not pasted.
 await p.evaluate(()=>{window.__copied=null;Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){window.__copied=String(t);return Promise.resolve();}},configurable:true});});
 await type('0 - 9');
 assert.equal((await own()).filter(c=>!c.h).length,0,'a list word hides the own key');
 await p.evaluate(()=>document.getElementById('scCopyBtn').click());
 await p.waitForFunction(()=>window.__copied!==null, null,{timeout:5000});
 assert.ok(!/Your own keys/.test(await p.evaluate(()=>window.__copied)),'the copy leaves out a key the box filtered away');
 await type('');
 assert.equal((await own()).filter(c=>!c.h).length,1,'clearing the box brings it back');
 await p.evaluate(()=>{window.__copied=null;document.getElementById('scCopyBtn').click();});
 await p.waitForFunction(()=>window.__copied!==null, null,{timeout:5000});
 assert.match(await p.evaluate(()=>window.__copied),/\nYour own keys: ! = Mute$/,'and the copy carries it again');
 assert.deepEqual(errors,[]);
 console.log('PASS the find box filters the reader\'s own keys too');
});
