// Round 9209: Reset to default clears the settings and keeps what the person made.
//
// Round 16742 (w2): the seed for vp-library.v1 was a JSON array, and since round 14370 the boot copies an array-shaped
// library to vp-corrupt-vp-library.v1 and drops the key before any reset is pressed - so this guard was red on a shape the
// store no longer accepts, not on the reset. The seed is the shape a library really has now; the assertions are unchanged.
//
// The dialog says it covers volume, speed, loop, theme, language, queue modes, the sleep timer and the rest of
// the choices, and it tells the reader their lists, history and stats stay. That second half is the one that
// matters most: a reset that clears a setting is an annoyance, a reset that clears somebody's library is a loss.
// The list it clears is a literal array that every round adds to, so the failure to catch is a content store
// added to that array by mistake - the dialog would still read correctly and the data would be gone.
//
// The test seeds one store of each kind, resets, and then asks which are still there: the library, the notes,
// the stats and the tags have to survive with their values unchanged, and the sort choice has to be gone.
const assert = require('node:assert/strict');

const CONTENT = {
  'vp-library.v1': JSON.stringify({ queue: [{ t: 'Saved video', u: 'https://example.com/v' }], favs: [], later: [], hist: [] }),
  'vp-notes.v1': JSON.stringify([{ t: 'my note' }]),
  'vp-stats.v1': JSON.stringify({ plays: 12 }),
  'vp-tags.v1': JSON.stringify({ a: ['tag1'] }),
};
const SETTING = 'vp-favsort.v1';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(({ content, setting }) => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'en'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
    Object.keys(content).forEach((key) => localStorage.setItem(key, content[key]));
    localStorage.setItem(setting, JSON.stringify({ v: 'az' }));
  }, { content: CONTENT, setting: SETTING });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  await p.evaluate(() => { const b = document.getElementById('resetAllBtn'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(600);
  const said = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    return bg ? bg.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  assert.ok(/queue, favourites, playlists, history and stats are kept/i.test(said), 'the dialog still says what it keeps (' + said.slice(0, 90) + ')');
  await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    const btns = bg ? bg.querySelectorAll('button') : [];
    if (btns.length) btns[btns.length - 1].click();
  });
  await p.waitForTimeout(1500);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(800);

  const after = await p.evaluate(({ content, setting }) => {
    const out = {};
    Object.keys(content).forEach((key) => { out[key] = localStorage.getItem(key); });
    out[setting] = localStorage.getItem(setting);
    return out;
  }, { content: CONTENT, setting: SETTING });

  const lost = Object.keys(CONTENT).filter((key) => after[key] === null);
  assert.deepEqual(lost, [], 'Reset to default keeps what the person made: ' + lost.join(', '));
  const changed = Object.keys(CONTENT).filter((key) => after[key] !== CONTENT[key]);
  assert.deepEqual(changed, [], 'and keeps it unchanged: ' + changed.join(', '));
  assert.equal(after[SETTING], null, 'while the setting it promises to clear is gone');

  assert.deepEqual(errors, []);
  console.log('PASS Reset to default clears the setting and keeps what the person made');
}).catch((e) => { console.error(e); process.exitCode = 1; });
