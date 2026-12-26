// With a filter on, the copy chip copies only the matching rows, but it still said "Copy the list" -
// a reader expected the whole sheet. The label now says what it will do, in the page's language.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const label=()=>p.evaluate(()=>({t:document.getElementById('scCopyBtn').textContent.trim(),a:document.getElementById('scCopyBtn').getAttribute('aria-label')}));
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.getElementById('scBox').open=true;});
 await p.waitForTimeout(300);
 assert.equal((await label()).t,'Copy the list','with no filter the chip offers the whole list');
 await p.locator('#scFind').fill('30'); await p.waitForTimeout(250);
 const f=await label();
 assert.equal(f.t,'Copy the matching rows','with a filter it says it copies the matching rows');
 assert.equal(f.a,f.t,'and the screen-reader label matches those words, so it is not doubled up');
 await p.locator('#scFind').fill(''); await p.waitForTimeout(250);
 assert.equal((await label()).t,'Copy the list','clearing the box restores the plain label');
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
 await p.waitForTimeout(800);
 await p.locator('#scFind').fill('30'); await p.waitForTimeout(250);
 assert.equal((await label()).t,'मिलती पंक्तियां कॉपी करें','and it reads in Hindi with the page');
 await p.locator('#scFind').fill(''); await p.waitForTimeout(250);
 assert.equal((await label()).t,'सूची कॉपी करें','going back to the whole list reads in Hindi too');
 assert.deepEqual(errors,[]);
 console.log('PASS the copy chip says what it will copy');
});
