// Round 9558 (w2): every picker that names a cue shows the time that tells its rows apart.
//
// The pickers printed the start floored to whole seconds, so the fixture's first two cues - 0.2s and 0.6s - both read
// "1. 0:00" and "2. 0:00". In a picker the time is how two rows are told apart, and a subtitle file often has two cues
// that begin with the same words. All five pickers use the app's own clock now, and whole seconds stay whole.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    // Each picker belongs to a card that fills itself when it opens, so open the five that own one.
    ['subtitleEdit262', 'parallel262', 'calibration263', 'structure263'].forEach((id) => { const c = document.getElementById(id); if (c) c.open = true; });
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
  });
  await p.waitForTimeout(700);
  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'cues9527.vtt'));
  await p.waitForTimeout(1200);
  // The pickers fill when their card opens, so open them now that the cues are loaded.
  await p.evaluate(() => {
    ['subtitleEdit262', 'parallel262', 'calibration263', 'structure263'].forEach((id) => { const c = document.getElementById(id); if (c) c.open = true; });
  });
  await p.waitForTimeout(700);

  const opts = (id) => p.evaluate((sel) => {
    const box = document.getElementById(sel);
    if (!box) return null;
    return [].slice.call(box.options).slice(0, 3).map((o) => (o.textContent || '').replace(/\s+/g, ' ').trim());
  }, id);

  const pickers = ['edCue262', 'czCue262', 'caOne263', 'caTwo263', 'csLine263'];
  for (const id of pickers) {
    const list = await opts(id);
    assert.ok(list && list.length >= 2, 'the picker ' + id + ' lists the cues');
    assert.match(list[0], /^1\. 0:00\.2 /, id + ' names the first cue at 0.2s ("' + list[0] + '")');
    assert.match(list[1], /^2\. 0:00\.6 /, id + ' names the second cue at 0.6s, so the two rows differ ("' + list[1] + '")');
  }

  // A cue that starts on a whole second keeps it whole.
  const third = (await opts('edCue262'))[2];
  assert.match(third, /^3\. 0:01 /, 'a cue at 1.0s reads 0:01, not 0:01.0 ("' + third + '")');

  assert.deepEqual(errors, []);
  console.log('PASS all five cue pickers show the times apart');
}).catch((e) => { console.error(e); process.exitCode = 1; });
