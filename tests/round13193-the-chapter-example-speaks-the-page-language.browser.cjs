// Round 13193 (w12): the chapter example in the paste box speaks the page's language, and still parses.
// GUARD-BUDGET: 180 s
//
// The box's aria-label was already translated; the example inside it was English in all three languages, so a Hindi or
// Gujarati reader was shown "0:00 Intro / 1:23 Chorus" as the model for what to type. The words change, the shape does
// not: the same two timestamps, one chapter per line. So this guard asserts both halves - the example differs from
// English in hi and gu, and the app's own paste path still reads the translated example as two chapters at 0:00 and 1:23.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const VIDEO = 'dQw4w9WgXcQ';
  const EN = '0:00 Intro\n1:23 Chorus';
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  const boot = async (lg) => {
    await p.evaluate((l) => { const k = 'vp-prefs.v1'; const c = JSON.parse(localStorage.getItem(k) || '{}'); c.lang = l; localStorage.setItem(k, JSON.stringify(c)); }, lg);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    if (lg !== 'en') await p.waitForFunction(() => { try { return T('Pause') !== 'Pause'; } catch (e) { return false; } }, null, { timeout: 30000 });
    await p.waitForTimeout(700);
  };
  const placeholder = () => p.evaluate(() => document.getElementById('markPasteText').getAttribute('placeholder'));

  await boot('en');
  const en = await placeholder();
  assert.equal(en, EN, 'the English example is unchanged: ' + JSON.stringify(en));

  const seen = { en };
  for (const lg of ['hi', 'gu']) {
    await boot(lg);
    const ph = await placeholder();
    seen[lg] = ph;
    assert.notEqual(ph, en, lg + ': the example is not the English one any more (' + JSON.stringify(ph) + ')');
    const lines = ph.split('\n');
    assert.equal(lines.length, 2, lg + ': still two lines, one chapter each (' + JSON.stringify(ph) + ')');
    const times = lines.map((l) => l.trim().split(/\s+/)[0]);
    assert.deepEqual(times, ['0:00', '1:23'], lg + ': the two timestamps are unchanged (' + JSON.stringify(times) + ')');
    assert.ok(lines.every((l) => l.trim().split(/\s+/).slice(1).join(' ').length > 0), lg + ': each line still names its chapter (' + JSON.stringify(ph) + ')');
  }

  // The half that matters: the app's own paste path reads the translated example as two chapters, not as nothing.
  const openVideo = async () => {
    await p.evaluate((id) => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + id; document.getElementById('loadBtn').click(); }, VIDEO);
    await p.waitForTimeout(2500);
    const frame = await fake.playerFrame(p);
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
    await p.waitForTimeout(500);
    await frame.evaluate(() => { window.__fakeState.duration = 300; reply({ event: 'infoDelivery', info: { currentTime: 0, duration: 300, playerState: 1, muted: false, volume: 100 } }); });
    await p.waitForTimeout(900);
  };
  for (const lg of ['hi', 'gu']) {
    await boot(lg);
    await openVideo();
    await p.evaluate((text) => { document.getElementById('markPasteText').value = text; document.getElementById('markPasteAdd').click(); }, seen[lg]);
    await p.waitForTimeout(600);
    const msg = await p.evaluate(() => document.getElementById('markPasteMsg').textContent);
    const store = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-marks.v1') || '{}'));
    const times = ((store[VIDEO] || []).map((m) => m.t)).sort((a, b) => a - b);
    // The answer is translated too, so the count is read from it rather than the English words: hi says
    // "जोड़े गए 2 पल." and gu its own sentence.
    assert.ok(/2/.test(msg), lg + ': the translated example adds two chapters (' + msg + ')');
    assert.deepEqual(times, [0, 83], lg + ': at the two times the example names (' + JSON.stringify(times) + ')');
    await p.evaluate(() => { const b = document.getElementById('markPasteText'); if (b) b.value = ''; });
  }
  console.log('PASS the chapter example speaks Hindi and Gujarati, and still parses as two chapters at 0:00 and 1:23');
}).catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });
