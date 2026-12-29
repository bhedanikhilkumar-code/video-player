// Round 8821: the daily-limit card's answers do what they say. Measured before this on a local file, limit 30 min and
// 1900s already watched today: the card came up ("Daily limit reached", "You have watched 32 min today.") and paused
// Round 10747 (w12): round 9043 then floored the minutes instead of rounding them, so the same 1900 s reads "31 min"
// today - the card is right and this expectation had drifted, which is why this guard was red on a clean tree. The
// figure is asserted against the floor now, not the rounding it used to have.
// the file, and pressing "+15 min more" dismissed the card, said "15 more minutes added for today." and left the file
// paused - the person had just said they wanted to carry on, and nothing said to press play. "Keep watching today"
// was the same. The sleep card's own "Keep watching 10 more min" has resumed playback for them since it was written.
// "Pause here" must stay paused, which is what stops this passing by resuming everything.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8821-the-limit-card-carries-on.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
run(async({p,boot,pick,files,errors})=>{
  const st=()=>p.evaluate(()=>{const v=document.querySelector('#lpVideo'),c=document.getElementById('vpLimit');
    return {t:+v.currentTime.toFixed(2),paused:v.paused,card:!!c,
      head:c?c.querySelector('h3').textContent:null,body:c?c.querySelector('p').textContent:null,
      toast:((document.getElementById('vpToast')||{}).textContent||'').replace(/\s+/g,' ').trim()};});
  // the store only loads when it carries a numeric total and a videos object (index.html:21469)
  const seedAndPlay=async()=>{
    await p.evaluate(()=>{
      const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.dailyLimit=30;localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));
      const s=JSON.parse(localStorage.getItem('vp-stats.v1')||'{}');
      s.total=typeof s.total==='number'?s.total:1900;s.plays=typeof s.plays==='number'?s.plays:0;
      s.videos=s.videos||{};s.days=s.days||{};
      const d=new Date(),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
      s.days[k]=1900;localStorage.setItem('vp-stats.v1',JSON.stringify(s));
      // Round 10747 (w12): "+15 min more" now saves the grant for the day (vp-dlim-grant.v1, read back on boot), so
      // the second and third rounds of this guard reloaded into 1900 s against a 30 + 15 minute limit and never
      // reached the card - the setup drifted, not the card. Each round starts with the grant cleared.
      localStorage.removeItem('vp-dlim-grant.v1');
    });
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443,null,{timeout:60000});
    await pick([files[0]]); await p.waitForTimeout(700);
    await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=8;v.play();});
  };
  const waitForCard=async()=>{await p.waitForFunction(()=>!!document.getElementById('vpLimit'),null,{timeout:25000});await p.waitForTimeout(300);};
  const press=async(a)=>{await p.evaluate(k=>{const c=document.getElementById('vpLimit');if(c){const b=c.querySelector('[data-a="'+k+'"]');if(b)b.click();}},a);await p.waitForTimeout(900);};

  await boot();

  // 1. "+15 min more" carries on
  await seedAndPlay(); await waitForCard();
  let s=await st();
  assert.equal(s.card,true,'the card comes up ('+s.card+')');
  assert.equal(s.head,'Daily limit reached','and says the limit was reached ('+s.head+')');
  assert.match(s.body,/31 min/,'naming what has been watched today, floored as round 9043 floors it - 1900 s is 31 min 40 s ('+s.body+')');
  assert.equal(s.paused,true,'with the local file paused ('+s.paused+')');
  const at=+s.t;
  await press('more');
  s=await st();
  assert.equal(s.card,false,'"+15 min more" takes the card away ('+s.card+')');
  assert.equal(s.paused,false,'and the file carries on ('+s.paused+')');
  assert.ok(s.t>=at,'from where it stopped ('+at+' -> '+s.t+')');
  assert.match(s.toast,/15 more minutes/,'with the note about the extra time ('+s.toast+')');

  // 2. "Keep watching today" carries on
  await seedAndPlay(); await waitForCard();
  await press('today');
  s=await st();
  assert.equal(s.card,false,'"Keep watching today" takes the card away ('+s.card+')');
  assert.equal(s.paused,false,'and the file carries on ('+s.paused+')');
  assert.match(s.toast,/Limit off/,'with its own note ('+s.toast+')');

  // 3. "Pause here" stays paused - this is the half that stops the round passing by resuming everything
  await seedAndPlay(); await waitForCard();
  await press('pause');
  s=await st();
  assert.equal(s.card,false,'"Pause here" takes the card away ('+s.card+')');
  assert.equal(s.paused,true,'and leaves the file paused ('+s.paused+')');
  await p.waitForTimeout(1200);
  assert.equal((await st()).paused,true,'still paused a second later');

  assert.deepEqual(errors,[]);
  console.log('PASS the limit card carries on: "+15 min more" and "Keep watching today" start the paused local file again from where it stopped, and "Pause here" leaves it paused');
});
