// Round 12992 (w13). The language card stopped blocking the page on a wide screen and still blocked it on a phone: at
// 390x844 the floating card sat at y 255-589 and the load button at y 487-535, so a click on the button landed on a
// language button instead. On a narrow screen the card is not an overlay at all now - it joins the page after the link
// card - and the guard is the same click it was on the wide screen: three seconds after ready, a click on #loadBtn lands.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.setViewportSize({width:390,height:844});
  await boot();
  p.setDefaultTimeout(30000);
  const ready=async()=>{ await p.waitForFunction(()=>!!window.__vpMainOk325, null,{timeout:60000}); };
  await ready();
  // A first visit is a browser with no saved preferences, and this harness seeds them.
  await p.evaluate(()=>{try{localStorage.clear();}catch(e){}});
  await p.reload({waitUntil:'domcontentloaded',timeout:60000});
  await ready();
  await p.waitForTimeout(3000);
  const hit=await p.evaluate(()=>{const b=document.getElementById('loadBtn');if(!b)return 'no-button';
    const r=b.getBoundingClientRect();const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    if(!e)return 'nothing-at-point';return b===e||b.contains(e)?'button':e.tagName.toLowerCase()+'#'+(e.id||'');});
  assert.equal(hit,'button','a click on the load button on a phone would land on '+hit+' instead of the button');
  let clicked=true; try{ await p.locator('#loadBtn').first().click({timeout:4000}); }catch(e){ clicked=false; }
  assert.ok(clicked,'the click on the load button did not land on a phone');
  const card=await p.evaluate(()=>{const c=document.querySelector('#lp360 .lp360-card');if(!c)return null;const r=c.getBoundingClientRect();
    return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),buttons:c.querySelectorAll('button').length};});
  assert.ok(card&&card.buttons>=4,'the language card is gone from the page: '+JSON.stringify(card));
  console.log('round12996: hit='+hit+' clicked='+clicked+' card='+JSON.stringify(card));
});
