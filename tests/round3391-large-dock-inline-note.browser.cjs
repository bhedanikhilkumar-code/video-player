const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  await p.setViewportSize({width:568,height:320});
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.addStyleTag({content:'#playerDock.is-mini{animation:none!important}'});
  await p.locator('#miniSizeBtn304').click();
  await p.evaluate(()=>{
    document.getElementById('a11yTap').click();
    [...document.querySelectorAll('#sleepChips button')].find(b=>/60/.test(b.textContent)).click();
  });
  const timer=p.locator('#miniSleepBtn304'), note=p.locator('#vpToast.show');
  for(const lang of ['en','hi','gu']){
    if(lang!=='en') await p.evaluate(()=>document.getElementById('langBtn').click());
    await p.waitForFunction(lang=>document.documentElement.lang===lang,lang);
    const secs=()=>p.evaluate(()=>{const m=document.getElementById('miniSleepBtn304').textContent.match(/\d+(?::\d\d)+/);return m?m[0].split(':').reduce((a,n)=>a*60+Number(n),0):null;});
    const sec0=await secs();
    await p.evaluate(()=>window.vpToastUndo(window.T('Saved to your library').repeat(12),()=>window.undo3391=true));
    await note.waitFor();
    // The note animates in and its width settles over a few frames; measuring on the next frame sometimes saw
    // a note whose text had not overflowed yet and reported clipped:false. Wait for its animations to finish and
    // for its width and scroll width to hold still across frames.
    const settled=await p.evaluate(async()=>{
      const n=document.getElementById('vpToast'), inner=n.firstElementChild;
      const deadline=performance.now()+5000; let last=null, still=0;
      // The note carries its own looping decoration, so "no animations running" never becomes true here. Its
      // box and text width do settle, so hold those still across four frames instead.
      while(performance.now()<deadline){
        const sig=inner.scrollWidth+'/'+inner.clientWidth+'/'+Math.round(n.getBoundingClientRect().width);
        if(sig===last){ if(++still>=4) return true; } else still=0;
        last=sig;
        await new Promise(r=>requestAnimationFrame(r));
      }
      return false;});
    assert.equal(settled,true,'the note settled before it is measured');
    assert.equal(await timer.isVisible(),false,'the timer yields its slot');
    const points=await p.evaluate(()=>{
      const note=document.getElementById('vpToast'), controls=[...document.querySelectorAll('#miniTools > button')];
      const rect=e=>e.getBoundingClientRect();
      const separate=(a,b)=>a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top;
      return {inside:note.parentElement.id==='miniTools', clipped:note.firstElementChild.scrollWidth>note.firstElementChild.clientWidth && getComputedStyle(note.firstElementChild).textOverflow==='ellipsis', buttons:[...note.querySelectorAll('button')].map(b=>{
        const r=rect(b),x=r.x+r.width/2,y=r.y+r.height/2;
        return {x,y,w:r.width,h:r.height,hits:b.contains(document.elementFromPoint(x,y)),separate:controls.every(e=>!rect(e).width || separate(r,rect(e)))};
      })};
    });
    assert.ok(points.inside && points.clipped, JSON.stringify(points));
    assert.equal(points.buttons.length,2);
    assert.ok(points.buttons.every(b=>b.w>=44 && b.h>=44 && b.hits && b.separate),JSON.stringify(points));
    if(process.env.VP_CAPTURE && lang==='hi') await p.screenshot({path:'/downloads/large-dock-inline-note.png'});
    let secMid=null;
    if(lang==='en'){await p.waitForTimeout(2200);secMid=await secs();assert.ok(sec0-secMid>=1,`the hidden countdown keeps counting (${sec0} -> ${secMid})`);}
    const b=points.buttons[lang==='hi'?0:1];
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x,y:b.y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await timer.waitFor();
    assert.equal(await note.count(),0);
    if(lang==='en'){const sec1=await secs();assert.ok(sec1<=secMid,`the countdown keeps its place after the note (${secMid} -> ${sec1})`);}
  }
  assert.ok(await p.evaluate(()=>window.undo3391),'touching Undo calls the original action');
  await p.evaluate(()=>window.toast('Saved',700));
  assert.equal(await timer.isVisible(),false);
  await timer.waitFor();
  assert.equal(await note.count(),0,'normal timeout restores the countdown slot');
  await p.evaluate(()=>window.toast('Saved',5000));
  await p.setViewportSize({width:390,height:844});
  await p.waitForFunction(()=>document.getElementById('vpToast')?.parentElement===document.body);
  assert.ok(await note.isVisible(),'portrait keeps the floating note');
  console.log('PASS notes take the timer slot alone, ellipsize, and keep Undo/dismiss reachable in all three languages');
});
