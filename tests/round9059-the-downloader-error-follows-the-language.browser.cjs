const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
// Round 9059: the downloader translates its error line once, when the failure happens, and never again. Its relang
// handler re-renders the Retry and Copy chips, the default status line, the download queue and the recent list - so a
// failure shown in English stays English after a switch to Hindi while every other line in that card moves. Same
// shape as the queue lane's defects: a sentence decided at one event that a later event should have re-worked.
// The test drives a real failure through the app's own door - a lookup the server refuses with a known code - then
// requires the error line and the Retry chip beside it to follow the switch together, in Hindi and Gujarati and back.
const API='https://vp-downloader.onrender.com';
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
function row(en,which){
  const m=html.match(new RegExp('"'+en.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'": \\["([^"]*)", "([^"]*)"\\]'));
  assert.ok(m,'index.html has a translation row for: '+en);
  return which==='gu'?m[2]:m[1];
}
require('./round538-harness.cjs')(async({p,boot,errors})=>{
  await p.route(API+'/**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({error:{code:'too_long'}})}));
  await boot();
  if(await p.locator('#dl').evaluate(e=>e.classList.contains('sec-collapsed')))await p.locator('#dl .sec-toggle').click();
  const st=()=>p.evaluate(()=>{const e=document.getElementById('dlError'),r=document.getElementById('dlRetryBtn');
    return {err:(e||{}).textContent||'',errHidden:!!(e||{}).hidden,retry:(r||{}).textContent||'',retryHidden:!!(r||{}).hidden,lang:document.documentElement.lang};});
  await p.fill('#dlUrl','https://example.com/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.waitForFunction(()=>{const e=document.getElementById('dlError');return e&&!e.hidden&&/too long/i.test(e.textContent);},null,{timeout:20000});
  const en=await st();
  assert.equal(en.err,'The video is too long.','the error line names the reason in English ('+en.err+')');
  assert.equal(en.retryHidden,false,'the Retry chip is offered for this failure');
  assert.equal(en.retry,'Retry','and reads in English ('+en.retry+')');
  for(const l of ['hi','gu']){
    await p.locator('#langBtn').click();
    await p.waitForFunction(x=>document.documentElement.lang===x&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',l,{timeout:15000});
    const s=await st();
    assert.equal(s.retry,row('Retry',l),'the Retry chip follows the switch to '+l+' ('+s.retry+')');
    assert.equal(s.err,row('The video is too long.',l),'and the error line it sits under follows it too ('+s.err+')');
    assert.equal(s.errHidden,false,'the error line stays on screen through the switch');
  }
  await p.locator('#langBtn').click();
  await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',null,{timeout:15000});
  const back=await st();
  assert.equal(back.err,'The video is too long.','switching back shows the English sentence again ('+back.err+')');
  console.log('round 9059 ok, console errors:',errors.length);
});
