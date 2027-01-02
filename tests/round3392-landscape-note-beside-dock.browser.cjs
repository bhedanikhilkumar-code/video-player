const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp=await c.newCDPSession(p);
  await p.setViewportSize({width:568,height:320});
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.addStyleTag({content:'#playerDock.is-mini{animation:none!important}#vpToast.show{animation:none!important}'});
  const dock=await p.locator('#playerDock').boundingBox();
  const long=()=>p.evaluate(()=>window.vpToastUndo(window.T('Saved to your library and removed three old entries from the queue'),()=>{}));
  const measure=()=>p.evaluate(()=>{
    const n=document.getElementById('vpToast'), r=n.getBoundingClientRect();
    const text=n.querySelector('.vp-toast-text3391')||n.firstChild;
    const tr=(text.getBoundingClientRect?text.getBoundingClientRect():null);
    const kids=[...n.children].map(k=>{const q=k.getBoundingClientRect();return {tag:k.tagName,cls:String(k.className),x:q.x,y:q.y,w:q.width,h:q.height,inside:q.left>=r.left-0.5&&q.right<=r.right+0.5&&q.top>=r.top-0.5&&q.bottom<=r.bottom+0.5};});
    return {note:{x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,right:r.right},textW:tr?tr.width:0,kids};
  });
  for(const lang of ['en','hi','gu']){
    if(lang!=='en') await p.evaluate(()=>document.getElementById('langBtn').click());
    await p.waitForFunction(lang=>document.documentElement.lang===lang,lang);
    for(const big of [false,true]){
      await p.evaluate(big=>{const t=document.getElementById('a11yTap');if(t.checked!==big)t.click();},big);
      await long();
      await p.locator('#vpToast.show').waitFor();
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const m=await measure();
      assert.ok(m.note.right<=568 && m.note.x>=0 && m.note.bottom<=320, `${lang} big=${big}: the note stays on screen ${JSON.stringify(m.note)}`);
      assert.ok(m.note.right<=dock.x-4 || m.note.y+m.note.h<=dock.y, `${lang} big=${big}: the note never covers the dock`);
      assert.ok(m.kids.every(k=>k.inside), `${lang} big=${big}: every part of the note sits inside its own box ${JSON.stringify(m.kids)}`);
      assert.ok(m.textW>=90, `${lang} big=${big}: the message keeps a readable column, got ${Math.round(m.textW)}px`);
      const targets=m.kids.filter(k=>k.tag==='BUTTON').map(k=>({x:k.x+k.w/2,y:k.y+k.h/2,w:k.w,h:k.h}));
      assert.equal(targets.length,2,`${lang} big=${big}: one dismiss and one Undo`);
      for(const t of targets){
        assert.ok(t.w>=44 && t.h>=44, `${lang} big=${big}: a finger-sized control, got ${Math.round(t.w)}x${Math.round(t.h)}`);
        assert.ok(await p.evaluate(([x,y])=>!!document.elementFromPoint(x,y)?.closest('button'),[t.x,t.y]),`${lang} big=${big}: the control is on top where it is touched`);
      }
      if(process.env.VP_CAPTURE && lang==='hi' && !big) await p.screenshot({path:'/downloads/landscape-note-beside-dock.png'});
      await p.evaluate(()=>document.getElementById('vpToast').classList.remove('show'));
    }
  }
  // a short note keeps its old one-line shape
  await p.evaluate(()=>{const t=document.getElementById('a11yTap');if(t.checked)t.click();window.toast(window.T('Saved'));});
  await p.locator('#vpToast.show').waitFor();
  const short=await measure();
  assert.ok(short.note.h<=80, `a short note stays one compact line, got ${Math.round(short.note.h)}px`);
  // portrait is untouched
  await p.setViewportSize({width:390,height:844});
  await p.evaluate(()=>window.toast(window.T('Saved to your library and removed three old entries from the queue')));
  await p.locator('#vpToast.show').waitFor();
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const portrait=await measure();
  assert.ok(portrait.textW>=200, `portrait keeps its wide note, got ${Math.round(portrait.textW)}px`);
  console.log('PASS a long note beside the docked player stays inside its own box, keeps a readable column, and its dismiss and Undo stay finger-sized in all three languages');
});
