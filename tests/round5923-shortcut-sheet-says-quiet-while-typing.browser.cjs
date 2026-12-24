// Every shortcut in the sheet stays quiet while a text box has the caret, but the sheet never said
// so - a reader who pressed M in the search box saw nothing and thought the key was broken.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const note=()=>p.evaluate(()=>{const n=document.getElementById('scNote');return n?n.textContent.replace(/\s+/g,' ').trim():null;});
 const muted=()=>p.evaluate(()=>document.getElementById('lpVideo').muted);
 const lang=async(n)=>{for(let i=0;i<n;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(700);}};
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
 await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
 await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.querySelectorAll('details').forEach(d=>d.open=true);});
 await p.waitForTimeout(300);
 assert.equal(await note(),'These keys stay quiet while you are typing in a text box.','the sheet says so in English');
 // The sentence has to be true: the same key typed into a box does nothing, and works outside it.
 await p.locator('#linkInput').click();
 await p.keyboard.press('m');
 await p.waitForTimeout(250);
 assert.equal(await p.evaluate(()=>document.getElementById('linkInput').value),'m','the letter lands in the box');
 assert.equal(await muted(),false,'and the shortcut does not fire while typing');
 await p.evaluate(()=>{document.getElementById('linkInput').value='';document.getElementById('linkInput').blur();});
 await p.waitForTimeout(200);
 await p.keyboard.press('m');
 await p.waitForTimeout(250);
 assert.equal(await muted(),true,'the same key does fire once the box lets go');
 await lang(1);
 assert.match(await note(),/^जब आप किसी टेक्स्ट बॉक्स में टाइप कर रहे हों/, 'and the note reads in Hindi');
 await lang(1);
 assert.match(await note(),/^જ્યારે તમે કોઈ ટેક્સ્ટ બોક્સમાં ટાઇપ કરતા હોવ/, 'and in Gujarati');
 assert.deepEqual(errors,[]);
 console.log('PASS the shortcut sheet says its keys stay quiet while typing');
});
