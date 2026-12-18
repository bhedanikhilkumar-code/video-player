const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
 // Round 3288: the palette filter is an editable text box, and round 3284 took
 // Home/End for the result list unconditionally - so while editing a query,
 // Home no longer moved the text caret to the start of what you typed (and End
 // never moved it to the end). The caret must keep its keys; the list jump is
 // still there when the caret is already at that edge (second press, or an
 // empty box).
 await p.locator('#palBtn').click();
 await p.locator('#vpPalIn').waitFor({state:'visible'});
 const actIndex=()=>p.locator('#vpPalList').evaluate(l=>Array.prototype.findIndex.call(l.querySelectorAll('.vp-pal-item'),d=>d.classList.contains('is-act')));
 const count=()=>p.locator('#vpPalList').evaluate(l=>l.querySelectorAll('.vp-pal-item').length);
 const caret=()=>p.locator('#vpPalIn').evaluate(i=>[i.selectionStart,i.selectionEnd]);
 await p.locator('#vpPalIn').fill('queue');
 await p.locator('#vpPalIn').evaluate(i=>i.setSelectionRange(2,2));
 await p.keyboard.press('Home');
 assert.deepEqual(await caret(),[0,0],'Home moves the text caret to the start while editing'); // FAILS without the fix: the list jump stole the key
 await p.keyboard.press('Home');
 assert.equal(await actIndex(),0,'a second Home (caret already at the start) jumps to the first result');
 await p.locator('#vpPalIn').evaluate(i=>i.setSelectionRange(2,2));
 await p.keyboard.press('End');
 assert.deepEqual(await caret(),[5,5],'End moves the text caret to the end while editing'); // FAILS without the fix
 await p.keyboard.press('End');
 assert.equal(await actIndex(),(await count())-1,'a second End (caret already at the end) jumps to the last result');
 await p.keyboard.press('Escape');
 await p.waitForFunction(()=>!document.querySelector('#vpPal'));
 assert.deepEqual(errors,[]);
 console.log('PASS palette keeps Home/End caret movement while editing, list jump still one press away at the caret edge');
}).catch(e=>{console.error(e);process.exitCode=1;});
