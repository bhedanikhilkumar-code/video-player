// The shortcut list could only be read on screen. A reader who wanted it on paper or in a note had
// to select every row by hand; one chip now copies the whole list as plain text in the page's language.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(600);}};
 const status=()=>p.evaluate(()=>document.getElementById('scCopyMsg').textContent.trim());
 await p.evaluate(()=>{window.__copied=null;navigator.clipboard.writeText=function(t){window.__copied=String(t);return Promise.resolve();};});
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.getElementById('scBox').open=true;});
 const shown=await p.evaluate(()=>{const b=document.getElementById('scCopyBtn').getBoundingClientRect();return b.width>2&&b.height>2;});
 assert.ok(shown,'the copy chip is on screen in the shortcuts card');
 await p.waitForTimeout(200);
 await p.evaluate(()=>document.getElementById('scCopyBtn').click());
 await p.waitForFunction(()=>window.__copied!==null, null,{timeout:5000});
 const text=await p.evaluate(()=>window.__copied);
 assert.match(text,/^Keyboard shortcuts\n\n/,'the copy starts with the list title');
 assert.match(text,/Space or K: play \/ pause/,'it carries the rows');
 assert.match(text,/Ctrl\+K: search everything/,'including the search row added later than the rest');
 const n=await p.evaluate(()=>document.querySelectorAll('#scBox ul li').length);
 assert.equal((await status()),'Copied '+n+' shortcuts.','the status line says how many were copied');
 await lang(1);
 assert.equal((await p.evaluate(()=>document.getElementById('scCopyBtn').textContent.trim())),'सूची कॉपी करें','the chip reads in Hindi');
 assert.match(await status(),/^\d+ शॉर्टकट कॉपी हुए\.$/,'and the count repaints in Hindi');
 await p.evaluate(()=>{window.__copied=null;});
 await p.evaluate(()=>document.getElementById('scCopyBtn').click());
 await p.waitForFunction(()=>window.__copied!==null, null,{timeout:5000});
 assert.match(await p.evaluate(()=>window.__copied),/^कीबोर्ड शॉर्टकट\n\n/,'a second copy is in the language on screen now');
 assert.match(await p.evaluate(()=>window.__copied),/सब कुछ खोजें/,'with the rows translated too');
 assert.deepEqual(errors,[]);
 console.log('PASS the shortcut list copies as text in the language on screen');
});
