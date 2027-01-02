// Run with: node tests/round12740-a-pin-that-the-daily-limit-card-waits-for-the-limit.browser.cjs
//
// Round 12740 (lane 11, the settings sentences). The Daily limit row says: "Suggests a rest after this much active
// watching." A pin, test-only, of the three things that sentence and its card promise: under the limit nothing
// interrupts; at the limit the card says the minutes watched; and "+15 min more" takes it away and keeps it away.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const day = new Date();
  const key = day.getFullYear() + '-' + String(day.getMonth() + 1).padStart(2, '0') + '-' + String(day.getDate()).padStart(2, '0');
  const card = () => p.evaluate(() => { const c = document.getElementById('vpLimit'); return c ? c.textContent.replace(/\s+/g, ' ').trim() : null; });
  const phase = async (secs) => {
    await p.evaluate(([key, secs]) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, dailyLimit: 240 }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
      const days = {}; days[key] = secs;
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: secs, plays: 1, videos: {}, days: days }));
    }, [key, secs]);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    const fake = require('./fake-player-iframe.cjs');
    await fake.install(p);
    await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('loadBtn').click(); });
    await p.waitForTimeout(2500);
    const frame = await fake.playerFrame(p);
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
    await p.waitForTimeout(11500);
    return card();
  };

  assert.equal(await phase(14300), null, 'under the limit the card stays away');

  const shown = await phase(14400);
  assert.match(String(shown), /Daily limit reached/, 'at the limit the card appears: ' + shown);
  assert.match(String(shown), /4 hr today/, 'and it names the time watched: ' + shown);

  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#vpLimit button')).find((x) => /15 min more/.test(x.textContent)); if (b) b.click(); });
  await p.waitForTimeout(700);
  assert.equal(await card(), null, 'the extra fifteen minutes closes the card');
  await p.waitForTimeout(11500);
  assert.equal(await card(), null, 'and the next check does not bring it back');

  assert.deepEqual(errors, []);
  console.log('round12740: the daily limit card waits for the limit and the extra fifteen minutes holds it off');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
