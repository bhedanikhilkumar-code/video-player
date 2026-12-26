// Round 9475 (w2): the countdown timer's minutes field declares min="1" max="720", but typing 999 and pressing
// Start answered "Enter minutes first" - the person had entered minutes, just not ones the card can use, and the
// note never said what the range was, so the only way to find it was to guess until the timer started. An empty
// field keeps "Enter minutes first"; a number outside the range now says the range.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const clearToast = async () => {
    // A note of another kind waits behind the one on screen, so each case starts with an empty line.
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t && t.classList.contains('show')) t.click(); });
    await p.waitForTimeout(200);
  };
  const start = async (value) => {
    await clearToast();
    await p.evaluate((v) => {
      const card = document.getElementById('tmCard418');
      if (card && !card.open) card.open = true;
      const f = document.getElementById('tmMin418');
      f.value = v;
      f.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('tmGo418').click();
    }, value);
    await p.waitForTimeout(250);
    return { note: await toast(), running: await p.evaluate(() => document.getElementById('tmGo418').getAttribute('aria-pressed')) };
  };

  const tooBig = await start('999');
  assert.equal(tooBig.running, 'false', 'en: a 999-minute timer does not start');
  assert.ok(/1/.test(tooBig.note) && /720/.test(tooBig.note), 'en: the note says the range (' + tooBig.note + ')');
  assert.ok(tooBig.note.indexOf('Enter minutes first') < 0, 'en: the note no longer tells someone who typed minutes to type minutes');

  const zero = await start('0');
  assert.equal(zero.running, 'false', 'en: a zero-minute timer does not start');
  assert.ok(/720/.test(zero.note), 'en: zero gets the range note too (' + zero.note + ')');

  const empty = await start('');
  assert.equal(empty.running, 'false', 'en: an empty field does not start');
  assert.ok(/Enter minutes first/.test(empty.note), 'en: the empty field keeps its own note (' + empty.note + ')');

  const ok = await start('15');
  assert.equal(ok.running, 'true', 'en: 15 minutes still starts the timer');
  await p.evaluate(() => document.getElementById('tmReset418').click());
  await p.waitForTimeout(150);

  // The note is a sentence, so it is translated like the rest of the card.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  const hi = await start('999');
  assert.equal(hi.running, 'false', 'hi: a 999-minute timer does not start');
  assert.ok(/[\u0900-\u097F]/.test(hi.note) && /720/.test(hi.note), 'hi: the range note is in Hindi (' + hi.note + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the timer says the range it accepts instead of asking for minutes that were already typed');
}).catch((e) => { console.error(e); process.exitCode = 1; });
