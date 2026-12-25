// Round 9436: the boot scan only catches a store that will not parse. vp-activity.v1 has two other ways to go bad, and both
// used to become an empty log with nothing kept and nothing said: valid JSON of the wrong shape (left in the store, then
// overwritten by the next change), and a value another tab breaks mid-session (never scanned at all).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const raw = () => p.evaluate(() => { try { return localStorage.getItem('vp-activity.v1'); } catch (e) { return 'ERR'; } });
  const copy = () => p.evaluate(() => { try { return localStorage.getItem('vp-corrupt-vp-activity.v1'); } catch (e) { return 'ERR'; } });
  const rows = () => p.evaluate(() => document.querySelectorAll('#alList li').length);
  const toastText = () => p.evaluate(() => { const el = document.getElementById('vpToast'); return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
  const waitNote = () => p.waitForFunction(() => {
    const el = document.getElementById('vpToast');
    return !!el && /Could not read your saved .* Starting fresh/.test(el.textContent || '');
  }, null, { timeout: 15000 }).catch((e) => { throw new Error('round9436: the note saying the saved activity could not be read never appeared, which is the promise this guard measures: ' + e.message); });
  const seed = (value, lang) => p.evaluate(({ v, l }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l || 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-activity.v1', v);
  }, { v: value, l: lang });
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(900); };
  const healthy = JSON.stringify([{ t: Date.now() - 60000, l: 'queue', k: 'a', x: ['Video A'], n: 1 }]);
  await boot();
  // 1. valid JSON of the wrong shape: kept, reset, said
  await seed('{"a":1}');
  await boot2();
  await waitNote();
  await p.waitForTimeout(200);
  const said = await toastText();
  assert.match(said, /Could not read your saved .* Starting fresh/, 'the person is told: ' + JSON.stringify(said));
  assert.match(said, /saved activity\b/, 'and told which store: ' + JSON.stringify(said));
  assert.match(said, /A copy was kept\./, 'and that the bytes are kept: ' + JSON.stringify(said));
  assert.equal(await copy(), '{"a":1}', 'the bytes are kept exactly under vp-corrupt-vp-activity.v1');
  assert.equal(await raw(), '[]', 'the log starts from an empty one: ' + JSON.stringify(await raw()));
  assert.equal(await rows(), 0, 'and the card shows no invented rows');
  // 2. broken mid-session by another tab: same seam, and the feature carries on
  await seed(healthy);
  await boot2();
  assert.equal(await rows(), 1, 'the healthy log draws its row');
  const p2 = await c.newPage(); p2.on('pageerror', () => {});
  await p2.goto(p.url(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  assert.ok(await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).then(() => true).catch(() => false),
    'round9436-a-damaged-activity-log-keeps-its-bytes: the app finished booting (window.__vpMainOk325) - the state this guard reads below is an '
    + 'unbooted page without it, and an unbooted page can satisfy the assertion for the wrong reason');
  const cut = await p2.evaluate(() => { const v = '{"broken":[{"t":1'; localStorage.setItem('vp-activity.v1', v); return v; });
  await p2.close();
  await waitNote();
  await p.waitForTimeout(400);
  assert.equal(await copy(), cut, 'the mid-session damage keeps its bytes: ' + JSON.stringify(await copy()));
  assert.equal(await raw(), '[]', 'and the log is reset rather than left broken: ' + JSON.stringify(await raw()));
  await p.evaluate(() => { const d = document.getElementById('activityCard'); if (d) { d.open = true; d.dispatchEvent(new Event('toggle')); } });
  await p.waitForTimeout(300);
  assert.equal(await rows(), 0, 'the card draws no invented rows: ' + String(await rows()));
  // 3. a healthy log is left alone and says nothing
  await seed(healthy);
  await boot2();
  await p.waitForTimeout(1400);
  assert.equal(await raw(), healthy, 'a readable log is untouched');
  assert.equal(await copy(), null, 'and nothing is copied');
  assert.ok(!/Could not read your saved .* Starting fresh/.test(await toastText()), 'and nothing is said: ' + JSON.stringify(await toastText()));
  assert.equal(await rows(), 1, 'its one row is drawn');
  console.log('PASS a damaged activity log keeps its bytes');
}).catch(e => { console.error(e); process.exitCode = 1; });
