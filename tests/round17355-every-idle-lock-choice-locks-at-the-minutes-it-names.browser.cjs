// Round 17355 (w12, timers lane): the touch lock's three idle choices - 5, 15 and 30 minutes - and the promise under them:
// "the lock comes on after that much no touch, typing, scrolling or playback ... Checked about every 15 seconds while this
// page is visible." Four guards mention lockIdle345 at all and every one of them sets it to 0 or -1, so the three timed
// choices were never measured at their fire points. Measured with the idle check clamped to Math.min(minutes, 5): this guard
// RED in 28 s, "with the lock set to 15 idle minutes, 14:30 of no activity does not lock". Clean: 38 s.
// Two shapes it had to get right: the idle check is a 15 s interval created at page load, so the clock is installed BEFORE
// the reload (a clock installed after the page is up never fires it); and a fresh open asks for the PIN whatever the away
// rule says, so each case unlocks first and no video plays - the row counts playback as activity.
// Run: NODE_PATH=<node_modules> node tests/round17355-every-idle-lock-choice-locks-at-the-minutes-it-names.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
const SALT='abcd1234', PIN='1234';
function fnv(salt,pin){let str=salt+':'+pin,h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=(h*0x01000193)>>>0;}return ('0000000'+h.toString(16)).slice(-8);}
const LOCK=JSON.stringify({s:SALT,h:fnv(SALT,PIN)});
run(async({p,boot})=>{
  const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);
  const locked=()=>p.evaluate(()=>{const l=document.getElementById('vpLock288');return !!(l&&l.open);});
  await boot();
  // the idle check is a 15 s interval created at page load, so the clock has to be in before the page is
  await p.clock.install({time:new Date('2026-12-19T12:00:00')});
  const seen=[];
  for(const n of [5,15,30]){
    await p.evaluate(({lock,n})=>{
      localStorage.setItem('vp-lock288.v1',lock);
      const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');
      pr.lockIdle345=n; pr.lockAway345=-1;
      localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));
    },{lock:LOCK,n});
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.evaluate(({PIN})=>{
      const l=document.getElementById('vpLock288'), inp=document.getElementById('vpLockIn288'), go=document.getElementById('vpLockGo288');
      if(l&&l.open&&inp&&go){ inp.value=PIN; inp.dispatchEvent(new Event('input',{bubbles:true})); go.click(); }
    },{PIN});
    await p.waitForTimeout(400);
    assert.equal(await locked(),false,'the PIN opens the lock before the idle clock starts');
    await p.clock.fastForward((n*60-30)*1000);
    assert.equal(await locked(),false,'with the lock set to '+n+' idle minutes, '+(n-1)+':30 of no activity does not lock');
    await p.clock.fastForward(60*1000);
    assert.equal(await locked(),true,'and the '+n+'-minute choice locks once that many idle minutes have gone');
    seen.push(n); T('case '+n+' ok');
  }
  assert.deepEqual(seen,[5,15,30],'all three idle choices were driven');
  console.log('PASS the idle lock fires at the minutes each choice names');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

