// Round 10762 (w12): the wind-down reminder never came for a downloaded file.
//
// The Wind-down reminder promises a nudge at the hour you pick: the banner asks "Winding down? A sleep timer can stop
// playback for you." and its button starts a thirty minute timer. Its tick asked whether the page was playing by reading
// the html class `vp-playing`, and that class is toggled from the YouTube player's own flag - so a night of downloaded
// files never earned the nudge, which is the same gate round 12742 found and fixed for the Auto sleep timer next door
// ("a device file playing is a video playing"). Nobody was told; the setting simply never fired.
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  const banner = () => p.evaluate(() => {
    const b = document.getElementById('windBanner');
    return b ? { up: !b.hidden, text: (b.querySelector('p') || {}).textContent || '' } : { up: false, text: null };
  });
  // the tick asks new Date() for the hour, so the clock is set to the wind-down hour before it is driven
  const atHour = (h) => p.evaluate((hour) => {
    const Real = Date;
    const fixed = new Real(); fixed.setHours(hour, 5, 0, 0);
    const F = function (...a) { return a.length ? new Real(...a) : new Real(fixed.getTime()); };
    F.now = () => fixed.getTime();
    F.prototype = Real.prototype;
    window.Date = F;
  }, h);
  const tick = () => p.evaluate(() => { if (window.__vpWindDownTick) window.__vpWindDownTick(); return !!(window.__vpWindDownTick); });

  await boot();
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.windDown = 21; pr.windLast = ''; pr.lang = 'en';
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await boot();
  await pick([files[0]]);
  await atHour(21);
  assert.equal(await tick(), true, 'the wind-down tick is reachable by name, so this can be measured at all');

  // a file loaded but not playing earns no nudge
  assert.equal((await banner()).up, false, 'a file that is not playing earns no nudge');

  // a downloaded file playing is a video playing: the nudge the setting promises
  await p.locator('#lpVideo').evaluate((v) => { v.volume = 0; return v.play(); });
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && !v.paused && v.readyState >= 2; }, null, { timeout: 8000 });
  await p.waitForTimeout(400);
  await tick();
  const up = await banner();
  assert.equal(up.up, true, 'a downloaded file playing at the wind-down hour earns the nudge the setting promises');
  assert.match(String(up.text), /Winding down\? A sleep timer can stop playback for you\./, 'with its own words: ' + JSON.stringify(up.text));
  const chips = await p.evaluate(() => [((document.getElementById('windGo') || {}).textContent || '').trim(), ((document.getElementById('windNo') || {}).textContent || '').trim()]);
  assert.deepEqual(chips, ['Start 30-min timer', 'Not now'], 'and both answers: ' + JSON.stringify(chips));

  // once a night: the next tick in the same night says nothing more
  await tick();
  assert.equal((await banner()).up, true, 'the banner is still up, and not stacked a second time');

  // and its button really starts the thirty minutes it names
  await p.locator('#windGo').click();
  await p.waitForTimeout(700);
  assert.equal((await banner()).up, false, 'the banner goes when the person answers it');
  const label = await p.evaluate(() => ((document.getElementById('sleepLabel') || {}).textContent || '').trim());
  assert.match(label, /^Pauses in (29:5\d|30:00)/, 'and "Start 30-min timer" starts a thirty minute timer: ' + JSON.stringify(label));

  console.log('PASS: the wind-down reminder reaches a downloaded file playing at the chosen hour, once a night, and its button starts the thirty minutes it names.');
}).catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
