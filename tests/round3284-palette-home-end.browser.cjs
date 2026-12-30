const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
 // Round 3284: the Search palette's result list is a listbox, but its keyboard
 // support stopped at ArrowUp/ArrowDown - with a long result list a keyboard-only
 // user had to walk the whole list one row at a time, while the app's other
 // option lists already jump with Home/End. Home/End must move the active option
 // to the first/last result, in the full list and after filtering.
 await p.locator('#palBtn').click();
 await p.locator('#vpPalIn').waitFor({state:'visible'});
 const actIndex=()=>p.locator('#vpPalList').evaluate(l=>Array.prototype.findIndex.call(l.querySelectorAll('.vp-pal-item'),d=>d.classList.contains('is-act')));
 const count=()=>p.locator('#vpPalList').evaluate(l=>l.querySelectorAll('.vp-pal-item').length);
 assert.ok((await count())>2,'palette should list several entries with an empty query');
 assert.equal(await actIndex(),0,'first result is active on open');
 await p.keyboard.press('End');
 assert.equal(await actIndex(),(await count())-1,'End jumps to the last result');
 const lastDesc=await p.locator('#vpPalIn').getAttribute('aria-activedescendant');
 assert.equal(lastDesc,await p.locator('#vpPalList .vp-pal-item.is-act').getAttribute('id'),'aria-activedescendant tracks the End jump');
 await p.keyboard.press('Home');
 assert.equal(await actIndex(),0,'Home jumps back to the first result');
 await p.locator('#vpPalIn').fill('queue');
 const fcount=await count();
 assert.ok(fcount>0,'filter keeps results');
 await p.keyboard.press('End');
 assert.equal(await actIndex(),fcount-1,'End jumps to the last filtered result');
 await p.keyboard.press('Enter');
 await p.waitForFunction(()=>!document.querySelector('#vpPal'));
 assert.deepEqual(errors,[]);
 console.log('PASS palette Home/End jump first/last result in the full and filtered lists, activedescendant tracks, Enter still opens');
}).catch(e=>{console.error(e);process.exitCode=1;});
