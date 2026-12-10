const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
// Every line the local player writes about a chapter or soft pause was written once with T() in
// the language of that moment and never rebuilt, so a language switch translated the card around
// it and left the status line in the old language. They all go through one sticky line now.
function wav(ms){const n=Math.round(8*ms),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
async function setLang(lang){
  for(let i=0;i<5;i++){
    if((await p.evaluate(()=>document.documentElement.lang))===lang&&(await p.evaluate(()=>document.querySelector('#langBtn').getAttribute('aria-busy')))==='false')return;
    await p.locator('#langBtn').click({force:true});
    try{await p.waitForFunction(l=>document.documentElement.lang===l&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',lang,{timeout:12000});return;}catch(e){}
  }
  throw new Error('could not switch to '+lang);
}
await p.locator('#lpFile').setInputFiles({name:'lines5570.wav',mimeType:'audio/wav',buffer:wav(8000)});
await p.waitForFunction(()=>Number.isFinite(document.getElementById('lpVideo').duration));
// soft pause
await p.locator('#lpSoftBtn').click();await p.waitForTimeout(300);
const SOFT='Soft pause on - the sound eases out and back in.';
assert.equal(await msg(),await T(SOFT),'the soft pause line is up');
await setLang('hi');
assert.equal(await msg(),await T(SOFT),'the soft pause line follows the language switch ('+JSON.stringify(await msg())+')');
await setLang('en');
// chapter added
await p.evaluate(()=>{document.getElementById('lpVideo').currentTime=1;});await p.waitForTimeout(300);
await p.locator('#lpChAdd').click();await p.waitForTimeout(300);
const ADD=()=>p.evaluate(()=>T('Chapter added at ')+'0:01'+'.');
assert.equal(await msg(),await ADD(),'the chapter added line is up');
await setLang('gu');
assert.equal(await msg(),await ADD(),'the chapter added line follows the language switch ('+JSON.stringify(await msg())+')');
await setLang('en');
// next chapter
await p.evaluate(()=>{document.getElementById('lpVideo').currentTime=0;});await p.waitForTimeout(300);
await p.locator('#lpChNext').click();await p.waitForTimeout(400);
const NEXT=()=>p.evaluate(()=>T('Next chapter')+' '+'0:01');
assert.equal(await msg(),await NEXT(),'the next chapter line is up');
await setLang('hi');
assert.equal(await msg(),await NEXT(),'the next chapter line follows the language switch ('+JSON.stringify(await msg())+')');
assert.deepEqual(errors,[]);
console.log('PASS soft pause, chapter added and next chapter lines all follow EN HI GU');
});
