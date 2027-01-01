const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8628: the fourth surface that describes a failure is the clipboard, and it was the only one still
// speaking on its own. "Copy error state" built its text from the media error code alone - name, code word,
// "media error N" - plus the file-error line, which only exists for a file picked off the device. For a link it
// copied "empty.mp4 - Unsupported (media error 4)" while the player line and the card directly above it said the
// body came back empty: the format blamed for an empty body, which is the misdiagnosis rounds 5548, 5575 and
// 8608 spent three rounds removing from the screen, surviving in the one copy a person pastes into a bug report.
// States driven, each copied and compared with what is on screen: a link that answered with no bytes, a link
// that 404s, and a file picked off the device that cannot be decoded.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8628-'));
const bad=path.join(dir,'broken.mp4');
fs.writeFileSync(bad,Buffer.from('this is not a video at all'));
await c.route('**/empty.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','content-length':'0','cache-control':'no-store'},body:''}));
await c.route('**/404.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/plain','cache-control':'no-store'},body:'no'}));
await c.grantPermissions(['clipboard-read','clipboard-write']);
const copy=async()=>{await p.evaluate(()=>document.getElementById('lpCopyErrBtn').click());await p.waitForTimeout(250);
  return p.evaluate(()=>navigator.clipboard.readText());};
const shown=()=>p.evaluate(()=>({line:(document.getElementById('lpSessionMsg')||{}).textContent||'',
  card:document.getElementById('recoveryMsg346').textContent.trim(),
  fileErr:(()=>{const e=document.getElementById('lpFileErr');return e&&!e.hidden?e.textContent:'';})()}));
await p.evaluate(()=>window.vpPlayUrl('https://q.test/empty.mp4'));
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(900);
const emptyShown=await shown();
const emptyCopy=await copy();
assert.match(emptyShown.line,/came back empty/,'the screen says the body came back empty ('+emptyShown.line+')');
assert.match(emptyCopy,/came back empty/,'and the copied report says the same thing ('+emptyCopy+')');
await p.evaluate(()=>window.vpPlayUrl('https://q.test/404.mp4'));
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error&&/404/.test(v.currentSrc||'');},null,{timeout:20000});
await p.waitForTimeout(900);
const notFoundShown=await shown();
const notFoundCopy=await copy();
assert.match(notFoundShown.line,/could not be played/,'the screen says the link could not be played ('+notFoundShown.line+')');
assert.match(notFoundCopy,/could not be played/,'and the copied report says so too ('+notFoundCopy+')');
await p.setInputFiles('#lpFile',[bad]);
await p.waitForTimeout(1200);
const fileShown=await shown();
const fileCopy=await copy();
assert.ok(fileShown.fileErr.length>0,'the file-error line is up for the broken file');
assert.match(fileCopy,/could not be played/,'the copied report carries the file sentence ('+fileCopy+')');
assert.match(fileCopy,/broken\.mp4/,'and names the file it is about ('+fileCopy+')');
console.log('round 8628 ok, console errors:',errors.length);
});
