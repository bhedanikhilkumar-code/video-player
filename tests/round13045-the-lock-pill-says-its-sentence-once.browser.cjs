// Round 13044 (w13). The lock pill's accessible name repeated its own instruction: with the veil open, the pill's
// aria-label read "Touch locked . hold to unlock - hold to unlock" while the text on screen said it once, so a screen
// reader read the instruction twice. The guard reads the name a screen reader reads, before and after a language change,
// because the text under it is rebuilt there.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  const fake=require('./fake-player-iframe.cjs');
  const ctx=p.context();
  await ctx.route('**/oembed**',(r)=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},
    body:JSON.stringify({title:'Title',author_name:'Channel'})}));
  await p.setViewportSize({width:1280,height:900});
  await boot();
  p.setDefaultTimeout(30000);
  await fake.install(p);
  await p.evaluate(()=>{const i=document.querySelector('#linkInput');i.value='https://www.youtube.com/watch?v=aaaaaaaaaaa';i.dispatchEvent(new Event('input',{bubbles:true}));});
  await p.locator('#loadBtn').first().click();
  await fake.waitForCommand(p,'setVolume',20000);
  await p.waitForTimeout(1200);
  assert.ok(await p.locator('#lockBtn').first().isVisible(),'premise: the lock control is not on screen');
  await p.locator('#lockBtn').first().click();
  await p.waitForTimeout(600);
  const name=()=>p.evaluate(()=>{const q=document.querySelector('.vp-lock-pill');
    return q?{label:q.getAttribute('aria-label'),text:q.textContent.trim()}:null;});
  const a=await name();
  assert.ok(a,'premise: the veil is not open, so there is no pill to read');
  const twice=(x)=>(String(x||'').match(/hold to unlock/gi)||[]).length;
  assert.equal(twice(a.label),1,'the pill\'s name says the instruction '+twice(a.label)+' times: '+JSON.stringify(a.label));
  // A language change rebuilds the text under the name; the name must not gain the duplicate back.
  await p.evaluate(()=>{ if (window.__vpApplyLang) window.__vpApplyLang(true); });
  await p.waitForTimeout(500);
  const b=await name();
  assert.ok(b,'the pill disappeared on a language change');
  assert.equal(twice(b.label),1,'after a language change the pill\'s name says the instruction '+twice(b.label)+' times: '+JSON.stringify(b.label));
  console.log('round13045: label='+JSON.stringify(a.label)+' afterLang='+JSON.stringify(b.label));
});
