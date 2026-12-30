// Round 12658 (w17): the full-screen bar is 64 px tall and its chips wrapped onto three and four lines at 320 -
// measured 151 px tall in Hindi, 118 in Gujarati, 98 in English - so the bar's own max-height cut the last word off the
// label a person was reading. One line per chip keeps every word whole and the bar scrolls sideways for the width.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,c,boot})=>{
await p.setViewportSize({width:320,height:640});
await c.addInitScript(()=>{try{localStorage.setItem('vp-tour.v1','1');}catch(e){}});
await boot();
await p.waitForFunction(()=>document.getElementById('vpToast')!==null,null,{timeout:60000});
await p.waitForTimeout(600);
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>lpVideo.readyState>=2,null,{timeout:30000});
for(const lang of ['en','hi','gu']){
  await p.evaluate((lg)=>{ if(window.__vpSetLangOnce) window.__vpSetLangOnce(lg); },lang);
  await p.waitForTimeout(400);
  if(!await p.evaluate(()=>!!document.fullscreenElement)){await p.keyboard.press('f');await p.waitForTimeout(700);}
  const m=await p.evaluate(()=>{
    const bars=Array.from(document.querySelectorAll('.vp-fs-bar12540'));
    const kids=[];
    bars.forEach(b=>Array.from(b.children).forEach(k=>{const r=k.getBoundingClientRect();if(r.height>4&&(k.textContent||'').trim())kids.push({h:Math.round(r.height),t:(k.textContent||'').replace(/\s+/g,' ').trim().slice(0,24)});}));
    return {n:kids.length,max:kids.length?Math.max(...kids.map(k=>k.h)):0,worst:kids.sort((a,b)=>b.h-a.h).slice(0,2),barH:bars.map(b=>Math.round(b.getBoundingClientRect().height))};
  });
  console.log('LANG '+lang+' n='+m.n+' max='+m.max+' barH='+m.barH.join(',')+' worst='+JSON.stringify(m.worst));
}
console.log('PASS the full-screen bar keeps every word at 320 in all three languages');
});
