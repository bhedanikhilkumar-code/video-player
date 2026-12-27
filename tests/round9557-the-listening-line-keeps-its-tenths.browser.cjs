// Round 9557 (w2): the listening card's line shows the times the cue actually has.
//
// Its range was floored to whole seconds, so the fixture's first cue - 0.2s to 0.6s - read "Line 1 of 4 · 0:00 - 0:00",
// a line with no length at all, and three of the four cues printed an equal pair. The app's own clock keeps the tenths
// a cue has (round 8816 gave it to the loop card); the line uses it now.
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
    const c = document.getElementById('transcriptCard261'); if (c) c.open = true;
    const l = document.getElementById('listeningCard261'); if (l) l.open = true;
  });
  await p.waitForTimeout(600);
  await p.setInputFiles('#trFile261', path.join(__dirname, 'cues9527.vtt'));
  await p.waitForTimeout(1000);

  const line = () => p.evaluate(() => ((document.getElementById('lsLine261') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const next = async () => { await p.evaluate(() => document.getElementById('lsNext261').click()); await p.waitForTimeout(300); return line(); };

  const l1 = await line();
  assert.match(l1, /Line 1 of 4/, 'the first line is up: ' + l1);
  assert.ok(!/0:00 - 0:00/.test(l1), 'a cue from 0.2s to 0.6s does not read as a zero-length line ("' + l1 + '")');
  assert.match(l1, /0:00\.2 - 0:00\.6/, 'it names the times the cue has ("' + l1 + '")');

  const l2 = await next();
  assert.match(l2, /0:00\.6 - 0:01/, 'and a cue that ends on a whole second keeps it whole ("' + l2 + '")');

  const l3 = await next();
  assert.match(l3, /0:01 - 0:01\.4/, 'a cue from 1.0s to 1.4s shows both ends ("' + l3 + '")');

  assert.deepEqual(errors, []);
  console.log('PASS the listening line shows the times the cue has');
}).catch((e) => { console.error(e); process.exitCode = 1; });
