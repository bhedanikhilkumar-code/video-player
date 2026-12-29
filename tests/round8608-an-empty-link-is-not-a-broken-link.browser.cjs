const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8608: a link whose response is zero bytes was described as one that "could not play" - the same
// words as a link that answered with a page, a wrong address, or a format this browser cannot open. Round
// 5548's rule for a picked file is that an empty source is not a format problem and the real thing should
// be named; for a link the app already fetches the body to sniff it, so it knows the size. Both surfaces now
// say it came back empty, each in its own terms: the player line names what came back empty, the queue card
// tells the person to try another link. Neither guesses why the host sent nothing.
await c.route('**/nothing.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4'},body:''}));
await c.route('**/page.mp4',r=>r.fulfill({status:200,headers:{'content-type':'text/html'},body:'<html>a page</html>'}));
await c.route('**/boom.mp4',r=>r.fulfill({status:500,headers:{'content-type':'text/plain'},body:''}));
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(400);};
const read=()=>p.evaluate(()=>({queue:document.getElementById('mediaQueueMsg347').textContent.trim(),
  line:document.getElementById('lpSessionMsg').textContent.trim(),
  code:document.getElementById('lpVideo').error?document.getElementById('lpVideo').error.code:null,
  played:document.getElementById('lpVideo').dataset.hasplayed||null}));
await add('https://m.test/nothing.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(2500);
const empty=await read();
assert.equal(empty.played,'no','the empty link never played');
assert.match(empty.line,/empty \(0 bytes\)/,'the player line names what came back empty ('+empty.line+')');
assert.doesNotMatch(empty.line,/could not play/,'and does not call it a link that could not play');
assert.match(empty.queue,/empty \(0 bytes\)/,'the queue card says it came back empty too ('+empty.queue+')');
assert.doesNotMatch(empty.queue,/could not play/,'and does not call it a link that could not play either');
assert.match(empty.queue,/another link/i,'the queue card still offers the next step ('+empty.queue+')');
assert.doesNotMatch(empty.queue,/damaged|format/i,'and neither surface guesses at a format problem');
await p.evaluate(()=>document.getElementById('mediaQueueClear347').click());
await p.waitForTimeout(300);
await add('https://m.test/page.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(1200);
const page=await read();
assert.doesNotMatch(page.line,/empty/i,'a page served as a video is not reported as empty ('+page.line+')');
assert.doesNotMatch(page.queue,/empty/i,'on either surface ('+page.queue+')');
assert.match(page.queue,/could not play/,'it keeps the plain wording ('+page.queue+')');
// A server error with no body is the server's failure, not a host that sent nothing: it keeps the plain wording.
await p.evaluate(()=>document.getElementById('mediaQueueClear347').click());
await p.waitForTimeout(300);
await add('https://m.test/boom.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(1500);
const boom=await read();
assert.doesNotMatch(boom.line,/empty/i,'a 500 with no body is not reported as an empty link ('+boom.line+')');
assert.match(boom.queue,/could not play/,'it keeps the plain failure wording ('+boom.queue+')');
console.log('round 8608 ok, console errors:',errors.length);
});
