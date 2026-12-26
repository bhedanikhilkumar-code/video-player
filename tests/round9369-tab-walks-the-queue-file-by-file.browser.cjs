const assert=require('node:assert/strict');
// Round 9369: round 445 promised that choosing a queued file keeps focus on it and that Tab continues to the next
// file. The first half held; the second never did, because each row is a file button followed by its own Remove
// button, so Tab from a file landed on the Remove button in between. On a fifty-file queue that is a hundred stops
// to walk the list. Tab goes file to file now, and Delete on the focused row is the keyboard route to the same
// removal the button performs - the button stays in the row, labelled, for the mouse and for browse mode.
require('./round445-harness.cjs')(async({p,pick})=>{
 await pick();
 await p.locator('#lpQueue [data-file-index="0"]').focus();
 await p.keyboard.press('Tab');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.fileIndex||null),'1','Tab from a queued file must reach the next file, not the Remove button in between');
 const rm=await p.evaluate(()=>{const b=document.querySelector('#lpQueue button[data-file-remove="0"]');return {there:!!b,tabIndex:b?b.tabIndex:null,label:b?b.getAttribute('aria-label'):null};});
 assert.equal(rm.there,true,'every row keeps its Remove button');
 assert.equal(rm.tabIndex,-1,'the Remove button is not a tab stop between two files');
 assert.ok(rm.label&&rm.label.length>0,'the Remove button still names the file it removes');
 await p.locator('#lpQueue [data-file-index="1"]').focus();
 await p.keyboard.press('Delete');
 await p.waitForFunction(()=>document.querySelectorAll('#lpQueue button[data-file-index]').length===3);
 const after=await p.evaluate(()=>({names:[...document.querySelectorAll('#lpQueue .file-name')].map(n=>n.textContent),inList:!!document.activeElement.closest('#lpQueue')}));
 assert.equal(after.names.includes('Middle.mp4'),false,'Delete removes the file whose row has focus');
 assert.equal(after.inList,true,'focus stays in the list after a keyboard removal');
 console.log('PASS: Tab walks the queue file by file, the Remove button is not a tab stop, and Delete removes the focused row.');
}).catch(e=>{console.error(e);process.exitCode=1;});
