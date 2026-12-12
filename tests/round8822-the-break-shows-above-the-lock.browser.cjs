// Round 8822: the eye break shows above the touch lock, because both are in the browser's top layer and the break
// enters it last.
// Measured before this with the screen locked (a plain click on #lockBtn - the hold is only for unlocking): the break
// paused the file, the card was shown, and document.elementFromPoint at its centre returned vp-lock-veil, with the
// Skip chip's centre hitting the veil too. The cause is the top layer, not z-index: .vp-lock-veil is a div with
// popover="manual" and matches(':popover-open'), while the overlay was a plain div, so the veil outranked it in both
// document orders - and stayed above it with the overlay at 100000 and 200000, the veil at 90000, and the overlay
// re-appended last. The overlay is a popover now and enters the top layer after the veil.
// Both orders are asserted, and so is the unlocked case, because the fix must not need a lock to be visible.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8822-the-break-shows-above-the-lock.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
run(async({p,boot,pick,files,errors})=>{
  const probe=()=>p.evaluate(()=>{
    const v=document.querySelector('#lpVideo'),veil=document.querySelector('.vp-lock-veil'),eye=document.getElementById('eyeOverlay268');
    const hitAt=(el)=>{if(!el)return null;const r=el.getBoundingClientRect();if(!r.width)return null;
      const e=document.elementFromPoint(r.left+r.width/2,Math.min(r.top+r.height/2,window.innerHeight-2));
      return e?(e.id||e.className||e.tagName):null;};
    let skipHit=null;
    if(eye&&!eye.hidden){const b=eye.querySelector('.eyeSkip268');if(b){const r=b.getBoundingClientRect();
      const e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);skipHit=e?(e.className||e.id||e.tagName):null;}}
    const mid=document.elementFromPoint(window.innerWidth/2,window.innerHeight/2);
    return {paused:v.paused,veil:!!veil,eyeShown:!!(eye&&!eye.hidden),
      eyeHit:hitAt(eye),skipHit,insideEye:!!(eye&&eye.contains(mid)),
      eyePopover:eye?eye.matches(':popover-open'):null,
      veilPopover:veil?veil.matches(':popover-open'):null};});
  const openBreak=async()=>{await p.evaluate(()=>{for(let i=0;i<1300;i++){window.__vpEyeTick268();const o=document.getElementById('eyeOverlay268');if(o&&!o.hidden)return;}});
    await p.waitForTimeout(300);};
  const waitBreakDone=async()=>p.waitForFunction(()=>{const o=document.getElementById('eyeOverlay268');return o&&o.hidden;},null,{timeout:30000});
  const seed=async()=>{
    await p.evaluate(()=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.eyeRest=20;localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));});
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443,null,{timeout:60000});
    await pick([files[0]]); await p.waitForTimeout(700);
    await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=8;v.play();});
    await p.waitForTimeout(400);
  };

  await boot();

  // 1. unlocked: the break still shows and still pauses, as it always did
  await seed();
  await openBreak();
  let s=await probe();
  assert.equal(s.eyeShown,true,'the break opens ('+s.eyeShown+')');
  assert.equal(s.paused,true,'and pauses the file ('+s.paused+')');
  assert.ok(s.insideEye,'and it is what is on screen ('+s.eyeHit+')');
  await waitBreakDone();
  assert.equal((await probe()).paused,false,'and the file carries on after it');

  // 2. the order that was broken: the overlay exists first, then the screen is locked, then the next break
  await p.evaluate(()=>document.getElementById('lockBtn').click());
  await p.waitForTimeout(400);
  s=await probe();
  assert.equal(s.veil,true,'the screen is locked by a plain click on #lockBtn ('+s.veil+')');
  assert.equal(s.veilPopover,true,'the veil is in the top layer ('+s.veilPopover+')');
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');if(v.paused)v.play();});
  await p.waitForTimeout(300);
  await openBreak();
  s=await probe();
  assert.equal(s.eyeShown,true,'the break opens while the screen is locked ('+s.eyeShown+')');
  assert.equal(s.paused,true,'it pauses the file ('+s.paused+')');
  assert.ok(s.insideEye,'and it is what is on screen, not the veil ('+s.eyeHit+')');
  assert.equal(s.eyePopover,true,'which it manages by being in the top layer itself ('+s.eyePopover+')');
  assert.match(String(s.skipHit),/eyeSkip268/,'its Skip chip can be reached ('+s.skipHit+')');

  // 3. skipping it while locked carries on
  await p.evaluate(()=>{const o=document.getElementById('eyeOverlay268');if(o){const b=o.querySelector('.eyeSkip268');if(b)b.click();}});
  await p.waitForTimeout(900);
  s=await probe();
  assert.equal(s.eyeShown,false,'Skip closes the break ('+s.eyeShown+')');
  assert.equal(s.paused,false,'and the file carries on ('+s.paused+')');
  assert.equal(s.veil,true,'with the screen still locked ('+s.veil+')');

  // 4. the other order: locked first, then the break opens for the first time
  await seed();
  await p.evaluate(()=>document.getElementById('lockBtn').click());
  await p.waitForTimeout(400);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');if(v.paused)v.play();});
  await openBreak();
  s=await probe();
  assert.equal(s.eyeShown,true,'a break opened after the lock is shown too ('+s.eyeShown+')');
  assert.ok(s.insideEye,'with the middle of the screen belonging to it ('+s.eyeHit+')');

  // 5. the same rule for the other interruption the app opens: the daily-limit card, which is also a plain element
  //    and also sits under the veil. Seed the watch store past a 30 minute limit, lock the screen, and play.
  await p.evaluate(()=>{
    const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.dailyLimit=30;localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));
    const st=JSON.parse(localStorage.getItem('vp-stats.v1')||'{}');
    st.total=typeof st.total==='number'?st.total:1900;st.plays=typeof st.plays==='number'?st.plays:0;st.videos=st.videos||{};st.days=st.days||{};
    const d=new Date(),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    st.days[k]=1900;localStorage.setItem('vp-stats.v1',JSON.stringify(st));});
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443,null,{timeout:60000});
  await pick([files[0]]); await p.waitForTimeout(700);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=8;v.play();});
  await p.evaluate(()=>document.getElementById('lockBtn').click());
  await p.waitForTimeout(400);
  await p.waitForFunction(()=>!!document.getElementById('vpLimit'),null,{timeout:25000});
  await p.waitForTimeout(400);
  const lim=await p.evaluate(()=>{const c=document.getElementById('vpLimit'),r=c.getBoundingClientRect();
    const mid=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    return {shown:!!c,inside:!!(mid&&c.contains(mid)),hit:mid?(mid.id||mid.className):null,
      popover:c.matches(':popover-open'),paused:document.querySelector('#lpVideo').paused,
      veil:!!document.querySelector('.vp-lock-veil')};});
  assert.equal(lim.veil,true,'the screen is still locked for the limit card ('+lim.veil+')');
  assert.equal(lim.shown,true,'the limit card comes up while locked ('+lim.shown+')');
  assert.equal(lim.inside,true,'so it is what is on screen, not the veil ('+lim.hit+')');
  assert.equal(lim.popover,true,'which it manages by being in the top layer itself ('+lim.popover+')');
  assert.equal(lim.paused,true,'with the file paused ('+lim.paused+')');

  assert.deepEqual(errors,[]);
  console.log('PASS the break shows above the lock: with the screen locked the break is what is on screen in both orders, its Skip chip is reachable and carries on, and the unlocked break is unchanged');
});
