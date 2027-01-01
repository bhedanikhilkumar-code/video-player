const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8606: the recovery countdown said "Next media link in 7s: q.test" - the host, which is what a row
// prints in its small line, while the row's own label is "2. q.test". Two links from one host are two rows
// that read the same without their numbers, so the line that says which link is about to open could not
// tell them apart. It now names the row the way the list does, so the countdown and the list agree about
// which link the person is being taken to.
await c.route('**/gone.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'<html>nope</html>'}));
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(350);};
const rowLabels=()=>p.evaluate(()=>[...document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')].map(b=>b.textContent));
const recovery=()=>p.evaluate(()=>document.getElementById('mediaQueueRecoveryMsg349').textContent.trim());
await p.evaluate(()=>{const s=document.getElementById('mediaQueueSkip349');s.checked=true;s.dispatchEvent(new Event('change'));const a=document.getElementById('mediaQueueAuto347');a.checked=true;a.dispatchEvent(new Event('change'));});
await add('https://one.test/first.mp4');
await add('https://one.test/second.mp4');
const rows=await rowLabels();
assert.equal(rows.length,2,'both links are queued');
assert.equal(rows[0],rows[1].replace('2.','1.'),'the two rows differ only by their number, which is the point ('+rows.join(' | ')+')');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>/Next media link in/.test(document.getElementById('mediaQueueRecoveryMsg349').textContent),null,{timeout:20000});
const line=await recovery();
assert.ok(line.includes(rows[1]),'the countdown names the next row exactly as the list names it ('+line+' vs '+rows[1]+')');
assert.ok(/\d+s:/.test(line),'and still counts down ('+line+')');
await p.waitForFunction(()=>/second\.mp4/.test(document.getElementById('lpVideo').currentSrc||''),null,{timeout:25000});
const cur=await p.evaluate(()=>(document.getElementById('lpVideo').currentSrc||'').split('/').pop());
assert.equal(cur,'second.mp4','the link the countdown named is the one that opened ('+cur+')');
console.log('round 8606 ok, console errors:',errors.length);
});
