// [ ] (30 seconds), Page Up / Page Down (1 minute), + / - (volume) and \ (speed back to 1x)
// all worked but were missing from the Keyboard shortcuts list, so nobody could find them.
// The list has a row for each now, in English, Hindi and Gujarati.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const rows={
  sc53:['30 seconds',/30 सेकंड/,/30 સેકંડ/],
  sc54:['1 minute',/1 मिनट/,/1 મિનિટ/],
  sc55:['volume up / down',/आवाज़ बढ़ाएं/,/અવાજ વધારો/],
  sc56:['playback speed back to 1x',/प्लेबैक स्पीड वापस 1x/,/પ્લેબેક સ્પીડ પાછી 1x/]
 };
 for(const [id,[en]] of Object.entries(rows)){
  const html=await p.evaluate(i=>{const r=document.getElementById(i);return r?r.textContent:''},id);
  assert.ok(html.includes(en),id+' English: '+html);
 }
 for(const [n,re] of [[1,/[\u0900-\u097F]/],[2,/[\u0A80-\u0AFF]/]]){
  await p.locator('#langBtn').click();
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
  await p.waitForTimeout(400);
  for(const [id,[en,hi,gu]] of Object.entries(rows)){
   const txt=await p.evaluate(i=>document.getElementById(i).textContent,id);
   const want=n===1?hi:gu;
   assert.match(txt,want,id+' lang '+n+': '+txt);
   assert.ok(!txt.includes(en),id+' left English in lang '+n+': '+txt);
  }
 }
 assert.deepEqual(errors,[]);
 console.log('PASS the four new shortcut rows exist and are translated');
});
