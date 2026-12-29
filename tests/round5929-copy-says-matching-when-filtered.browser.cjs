// With the find box filtering the sheet, the copy held a handful of rows while the status line said
// it copied the list - a reader pasting it into a note believed they had every key.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const msg=()=>p.evaluate(()=>document.getElementById('scCopyMsg').textContent.trim());
 const copy=async()=>{await p.evaluate(()=>{window.__copied=null;document.getElementById('scCopyBtn').click();});await p.waitForFunction(()=>window.__copied!==null, null,{timeout:5000});return p.evaluate(()=>window.__copied);};
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.getElementById('scBox').open=true;Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){window.__copied=String(t);return Promise.resolve();}},configurable:true});});
 await p.waitForTimeout(300);
 const all=await p.evaluate(()=>document.querySelectorAll('#scBox ul li').length);
 await copy();
 assert.equal(await msg(),'Copied '+all+' shortcuts.','with no filter the line counts the whole list');
 await p.locator('#scFind').fill('30'); await p.waitForTimeout(250);
 const n=await p.evaluate(()=>Array.prototype.filter.call(document.querySelectorAll('#scBox ul li'),li=>!li.hidden).length);
 assert.ok(n>0&&n<all,'the filter narrows the list');
 await copy();
 assert.equal(n,1,'the word 30 narrows the list to one row');
 assert.equal(await msg(),'Copied 1 matching shortcut.','with a filter the line says it is only the matching row, in the singular');
 await p.locator('#scFind').fill('second'); await p.waitForTimeout(250);
 const many=await p.evaluate(()=>Array.prototype.filter.call(document.querySelectorAll('#scBox ul li'),li=>!li.hidden).length);
 assert.ok(many>1,'a broader word keeps several rows');
 await copy();
 assert.equal(await msg(),'Copied '+many+' matching shortcuts.','several rows read in the plural');
 await p.locator('#scFind').fill(''); await p.waitForTimeout(250);
 await copy();
 assert.equal(await msg(),'Copied '+all+' shortcuts.','and clearing the filter goes back to the plain count');
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
 await p.waitForTimeout(800);
 await p.locator('#scFind').fill('30'); await p.waitForTimeout(250);
 await copy();
 assert.equal(await msg(),'1 मिलता शॉर्टकट कॉपी हुआ.','and the line reads in Hindi when the page does');
 assert.deepEqual(errors,[]);
 console.log('PASS the copy says when it is only the matching rows');
});
