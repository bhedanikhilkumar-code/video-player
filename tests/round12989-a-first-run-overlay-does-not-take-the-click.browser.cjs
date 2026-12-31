// Round 12980 (w13). A first-run overlay may not take a click meant for the app's own controls. Two of them did: the
// language card (#lp360) opened two to three seconds after the app said it was ready and its full-screen popover swallowed
// the click, and on the next load the tour overlay (#tourOverlay) did the same. Both are still offered - the language pick
// and the tour stay - but neither may sit between a person and a button. The guard is the click, on a fresh load and on a
// reload in the same context, because that is what hurt.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  await p.setViewportSize({width:1280,height:900});
  await boot();
  p.setDefaultTimeout(30000);
  const ready=async()=>{ await p.waitForFunction(()=>!!window.__vpMainOk325, null,{timeout:60000}); };
  const check=async(label)=>{
    await p.waitForTimeout(3000);
    const hit=await p.evaluate(()=>{const b=document.getElementById('loadBtn');if(!b)return 'no-button';
      const r=b.getBoundingClientRect();const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      if(!e)return 'nothing-at-point';return b===e||b.contains(e)?'button':e.tagName.toLowerCase()+'#'+(e.id||'');});
    assert.equal(hit,'button',label+': a click on the load button would land on '+hit+' instead of the button');
    let clicked=true; try{ await p.locator('#loadBtn').first().click({timeout:4000}); }catch(e){ clicked=false; }
    assert.ok(clicked,label+': the click on the load button did not land');
    const overlays=await p.evaluate(()=>({lang:!!document.getElementById('lp360'),tour:!!document.getElementById('tourOverlay')}));
    return {label,hit,clicked,overlays};
  };
  await ready();
  // A first visit is a browser with no saved preferences, and this harness seeds them. Clearing them and reloading is the
  // state the overlays are for, and it is the state the guard has to measure in.
  await p.evaluate(()=>{try{localStorage.clear();}catch(e){}});
  await p.reload({waitUntil:'domcontentloaded',timeout:60000});
  await ready();
  const first=await check('first load');
  await p.reload({waitUntil:'domcontentloaded',timeout:60000});
  await ready();
  const second=await check('reload');
  console.log('round12989: '+JSON.stringify({first,second}));
});
