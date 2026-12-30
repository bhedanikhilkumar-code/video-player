// The toast's close button was the one visible control whose label stayed English after a language
// switch, so a screen reader still said "Dismiss" in Hindi and Gujarati.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const label=()=>p.evaluate(()=>{const b=document.getElementById('vpToastClose');return b?b.getAttribute('aria-label'):null;});
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(700);}};
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;});
 await p.evaluate(()=>window.toast('Hello there'));
 await p.waitForTimeout(300);
 assert.equal(await label(),'Dismiss','the close button is labelled in English');
 await lang(1);
 assert.equal(await label(),'हटाएं','and follows the page into Hindi');
 await lang(1);
 assert.equal(await label(),'દૂર કરો','and into Gujarati');
 await lang(1);
 assert.equal(await label(),'Dismiss','and back to English');
 // A toast raised after the switch is built fresh, so it has to carry the current language too.
 await lang(1);
 await p.evaluate(()=>{const t=document.getElementById('vpToast');if(t)t.classList.remove('show');});
 await p.evaluate(()=>window.toast('फिर से'));
 await p.waitForTimeout(300);
 assert.equal(await label(),'हटाएं','a toast raised in Hindi is labelled in Hindi');
 assert.deepEqual(errors,[]);
 console.log('PASS the toast close button label follows the language');
});
