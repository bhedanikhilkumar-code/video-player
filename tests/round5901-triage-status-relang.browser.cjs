// The Watch later triage card wrote its status once in whatever language was live at that
// moment, so "Watch later is empty." stayed English after switching to Hindi or Gujarati
// while the buttons under it were translated.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const msg=()=>p.evaluate(()=>document.getElementById('trMsg').textContent);
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(400);}};
 const startTriage=()=>p.evaluate(()=>{const c=document.getElementById('triageCard');if(!c.open){c.open=true;c.dispatchEvent(new Event('toggle'));}const b=[...document.querySelectorAll('#trAct .chip')].find(x=>/Start triage/.test(x.textContent));if(b)b.click();});
 await startTriage();
 await p.waitForTimeout(400);
 assert.equal(await msg(),'Watch later is empty.','English status with an empty Watch later');
 await lang(1);
 assert.equal(await msg(),'बाद में देखें खाली है.','Hindi status after the switch');
 await lang(1);
 assert.equal(await msg(),'પછી જુઓ ખાલી છે.','Gujarati status after the switch');
 // The same note survives a repaint of the card, not only the language hook.
 await p.evaluate(()=>{const c=document.getElementById('triageCard');c.open=false;c.dispatchEvent(new Event('toggle'));c.open=true;c.dispatchEvent(new Event('toggle'));});
 await p.waitForTimeout(300);
 assert.equal(await msg(),'પછી જુઓ ખાલી છે.','the note is rebuilt by the card paint, still in Gujarati');
 assert.deepEqual(errors,[]);
 console.log('PASS the triage status follows the language, en/hi/gu');
});
