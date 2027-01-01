const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3451: the local card's two status lines were written once, in whatever language was live at that
// moment, so switching language left them in the old one - including the line that explains why a file
// would not play, which is the only thing that says so.
const ERR='This file could not be played. It may be damaged, or in a format this browser cannot open.';
const JUMP='Use m:ss or h:mm:ss within this file.';
await p.setViewportSize({width:390,height:844});
await p.waitForTimeout(800);
const say=()=>p.evaluate(()=>{const g=id=>document.getElementById(id);
 return {lang:document.documentElement.lang,
  err:g('lpFileErr')?(g('lpFileErr').textContent||'').trim():null,errHidden:g('lpFileErr')?g('lpFileErr').hidden:null,
  jump:g('lpJumpMsg')?(g('lpJumpMsg').textContent||'').trim():null};});
const T=k=>p.evaluate(x=>window.T(x),k);
await p.setInputFiles('#lpFile',fx.broken('broken.mp4'));
await p.waitForTimeout(2000);
let s=await say();
assert.equal(s.errHidden,false,'the broken file shows the error line');
assert.equal(s.err,await T(ERR),'it starts in the page language (English)');
// an interactive language change repaints in yielded batches, so wait for the pass to finish
const switchLang=async()=>{await p.evaluate(()=>document.getElementById('langBtn').click());
 await p.waitForFunction(()=>{const b=document.getElementById('langBtn');return b&&b.getAttribute('aria-busy')!=='true';},null,{timeout:15000});
 await p.waitForTimeout(250);};
await switchLang();
s=await say();
assert.equal(s.lang,'hi','the page switched to Hindi');
assert.notEqual(s.err,ERR,'the error line is no longer the English original');
assert.equal(s.err,await T(ERR),'the error line follows the page language');
// the jump-to-time complaint has the same job
await p.setInputFiles('#lpFile',fx.clip('long.mp4', 20));
await p.waitForTimeout(1600);
await p.evaluate(()=>{const j=document.getElementById('lpJump');j.value='999:99';
 const f=document.getElementById('lpJumpForm');if(f&&f.requestSubmit)f.requestSubmit();
 const b=document.getElementById('lpJumpBtn');if(b)b.click();});
await p.waitForTimeout(600);
s=await say();
assert.equal(s.jump,await T(JUMP),'the jump complaint is in Hindi too');
const hindiJump=s.jump;
await switchLang();
s=await say();
assert.equal(s.lang,'gu','the page switched to Gujarati');
assert.notEqual(s.jump,hindiJump,'the jump complaint is no longer Hindi');
assert.equal(s.jump,await T(JUMP),'the jump complaint follows the page language');
// a valid jump writes a time, which must not be repainted as a translated message
await p.evaluate(()=>{const j=document.getElementById('lpJump');j.value='0:05';
 const f=document.getElementById('lpJumpForm');if(f&&f.requestSubmit)f.requestSubmit();
 const b=document.getElementById('lpJumpBtn');if(b)b.click();});
await p.waitForTimeout(600);
const timeMsg=(await say()).jump;
assert.ok(/^\d+:\d\d$/.test(timeMsg||''),'a valid jump writes a time ('+timeMsg+')');
await switchLang();
assert.equal((await say()).jump,timeMsg,'a language switch leaves that time alone instead of painting a message over it');
assert.equal(errors.length,0,'no console errors: '+errors.join(' | '));
console.log('PASS the error line and the jump complaint both follow the page language');
process.exit(0);});
