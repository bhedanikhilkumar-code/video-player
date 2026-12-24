const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A direct link whose host accepts the connection and then sends nothing used to leave the app
// silent: the status line still read "Select one or more local files" and the recovery card sat
// on "Waiting for playable media..." for as long as anyone watched, so a slow link and a dead
// one looked the same. A link that has sent no media after ten seconds now says so, and the
// line goes back to normal as soon as media arrives.
const KEY='This link has not sent any media yet. The host may be slow or blocking it. Check the address, then retry this source.';
const DEFAULT='Select one or more local files.';
function wav(ms){const n=Math.round(8*ms),b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;}
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
await c.route('**/__stall5560.mp4',()=>{});
await c.route('**/__ok5560.wav',r=>r.fulfill({status:200,contentType:'audio/wav',body:wav(200)}));
// 1. a link that never answers
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__stall5560.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForTimeout(3000);
assert.ok((await msg()).indexOf(KEY)<0,'nothing is claimed before the wait is over ('+JSON.stringify(await msg())+')');
await p.waitForFunction(k=>document.getElementById('lpSessionMsg').textContent.indexOf(k)>=0,KEY,{timeout:14000});
assert.equal(await msg(),await T(KEY),'a link that sent no media says so, in the language on screen');
// the same line repaints on a language switch, like the other failure lines
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
assert.equal(await msg(),await T(KEY),'the no-media notice follows the language switch');
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='gu'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
// 2. a link that does answer must not be accused of silence
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__ok5560.wav';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>Number.isFinite(document.getElementById('lpVideo').duration));
await p.waitForTimeout(11000);
const after=await msg();
assert.ok(after.indexOf(KEY)<0,'a link that answers is never called silent ('+JSON.stringify(after)+')');
assert.notEqual(after,DEFAULT+'', 'the line left the untouched default behind ('+JSON.stringify(after)+')');
assert.deepEqual(errors,[]);
console.log('PASS a link that never answers says so, follows EN HI GU, and a link that answers is left alone');
});
