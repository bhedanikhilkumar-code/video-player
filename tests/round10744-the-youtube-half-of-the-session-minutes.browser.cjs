// Round 10744 (w12): the YouTube half of the sleep timer's session minutes. Round 10742 made the minutes count the
// seconds something is actually playing, using the test the sleep block already trusts - playing || local ||
// reference. The local-file half is proven by that round's guard; `playing` is the YouTube player's own state, and
// this harness had no player, so the other half was named unproven. It is proven here, through the shared fake player
// (tests/fake-player-iframe.cjs), which now honours playVideo and pauseVideo the way a real one does.
const assert=require('node:assert/strict');
const path=require('node:path');
const harness=require('./round538-harness.cjs');
const fake=require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname,'..'));

(async()=>{
  await harness(async({p})=>{
    await fake.install(p);
    await p.evaluate(()=>{
      const inp=document.querySelector('#url, #linkInput, input[type="url"]');
      if(!inp) throw new Error('no link input on the page');
      inp.value='https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(()=>{const f=document.querySelector('iframe');return !!f;},null,{timeout:20000});
    await p.waitForTimeout(1200);
    await p.locator('#ctl-sleep').evaluate(e=>{e.open=true;});
    await p.locator('#sleepMinutes').fill('10');
    await p.locator('#sleepStart').click();
    await p.waitForTimeout(500);

    // two minutes of the player reporting that it is playing, five seconds at a time on the timer's own tick
    await p.evaluate(()=>{window.__n744=Date.now;window.__d744=0;Date.now=()=>window.__n744()+window.__d744;});
    for(let i=0;i<24;i++){
      await p.evaluate(d=>{window.__d744=d;},(i+1)*5000);
      await p.waitForTimeout(1100);
    }
    const mid=await p.locator('#sleepLabel').innerText();
    assert.match(mid,/Pauses in/,'the timer is still counting: '+mid);

    // then the clock runs past the end
    await p.evaluate(()=>{window.__d744=11*60000;});
    await p.waitForTimeout(2500);
    const said=await p.locator('#sleepLabel').innerText();
    assert.match(said,/This session: /,'the session line is there: '+said);
    const mins=Number((said.match(/This session: (\d+) min/)||[])[1]);
    assert.ok(Number.isFinite(mins),'the session line names minutes: '+said);
    assert.ok(mins>=2&&mins<=3,'the YouTube minutes count the watching, not the clock: two minutes of a playing player and nine of them idle is about two - it said '+mins);
    console.log('PASS: the YouTube half of the session minutes counts the playing time (' + mins + ' min).');
  });
})().catch(e=>{console.error(e);process.exitCode=1;});
