const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
// Picking a file with nothing in it put "This file is empty (0 bytes). Choose another file."
// in the player's status line, and directly under it the recovery card said "This source or
// format is not supported here." - the format blamed for a file that has no bytes at all, the
// same mistake the status line stopped making. The card now says what the player says, and
// still blames the format for a file that has bytes but cannot be decoded. Round 5575.
const EMPTY='This file is empty (0 bytes). Choose another file.';
const KIND='This source or format is not supported here.';
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>(e.textContent||'').trim());
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>(e.textContent||'').trim());
const T=k=>p.evaluate(k=>T(k),k);
async function setLang(lang){for(let i=0;i<4;i++){const cur=await p.evaluate(()=>document.documentElement.lang);if(cur===lang)return;await p.locator('#langBtn').click();await p.waitForFunction(c=>document.documentElement.lang!==c&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',cur,{timeout:30000});}throw new Error('could not switch to '+lang);}
async function waitCard(re,ms){const started=Date.now();while(Date.now()-started<ms){const t=await card();if(re.test(t))return t;await new Promise(r=>setTimeout(r,100));}return await card();}

// 1. An empty file: both surfaces say the file is empty.
await p.locator('#lpFile').setInputFiles({name:'empty5575.mp4',mimeType:'video/mp4',buffer:Buffer.alloc(0)});
await p.waitForFunction(()=>/0 bytes/.test(document.getElementById('lpSessionMsg').textContent));
assert.equal(await msg(),EMPTY,'the player line names the empty file');
assert.equal(await card(),EMPTY,'the recovery card names the empty file too ('+JSON.stringify(await card())+')');
assert.ok(!/not supported/i.test(await card()),'the card does not blame the format for an empty file');

// 2. The card's line follows the language like the rest of it.
await setLang('hi');
const hiCard=await card(), wantHi=await T(EMPTY);
assert.notEqual(wantHi,EMPTY,'hi has a translation for the empty-file line');
assert.equal(hiCard,wantHi,'hi: the card follows the language switch ('+JSON.stringify(hiCard)+')');
await setLang('en');

// 3. A file with bytes that cannot be decoded keeps the format message on both surfaces.
// round 5593 sniffs the first bytes: these carry an mp4 ftyp box, so the file is judged a
// media file that will not decode, which is the case this test is about.
await p.locator('#lpFile').setInputFiles({name:'junk5575.mp4',mimeType:'video/mp4',buffer:Buffer.from([0,0,0,0x18,0x66,0x74,0x79,0x70,0x6d,0x70,0x34,0x32,0,0,0,0,1,2,3,4,5,6,7,8])});
await p.waitForFunction(()=>/could not be played/i.test(document.getElementById('lpSessionMsg').textContent));
const kindCard=await waitCard(/not supported|decoded/i,6000);
assert.equal(kindCard,KIND,'a non-empty file that cannot be decoded still gets the format message ('+JSON.stringify(kindCard)+')');
assert.ok(!/is empty/i.test(kindCard),'a file with bytes is never called empty by the card');
assert.deepEqual(errors,[]);
console.log('PASS the recovery card names an empty file as empty and keeps the format message for a damaged one: '+JSON.stringify({hiCard,kindCard}));
});
