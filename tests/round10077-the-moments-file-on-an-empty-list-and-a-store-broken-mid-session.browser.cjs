// Round 10077: what the moments file does with nothing to write, and what it does when the moments store goes bad
// while the page is open.
//
// Two questions from the seam, each measured on its own seeded store. With no moments at all the file is not written
// and the app says so in its own words, so a person does not get an empty file that looks like a backup. With the store
// broken by another tab mid-session the file still carries the moments this tab is showing, because those rows are what
// the person sees on the card - the file and the card agree.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  const seed = (marks) => p.evaluate((m) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    if (m) localStorage.setItem('vp-marks.v1', JSON.stringify(m));
  }, marks);
  const watchToast = () => p.evaluate(() => {
    window.__seen = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s); }).observe(t, { childList: true, subtree: true, characterData: true });
  });
  const grab = (id) => p.evaluate(async (btnId) => {
    window.__blob = null;
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b) => { window.__blob = b; return 'blob:x'; };
    const b = document.getElementById(btnId);
    if (b) b.click();
    await new Promise(r => setTimeout(r, 700));
    URL.createObjectURL = orig;
    return window.__blob ? await window.__blob.text() : 'NO BLOB';
  }, id);
  const openVideo = async () => {
    await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
    await p.waitForTimeout(1400);
  };

  // Phase A: a video with no moments at all.
  await seed(null);
  await boot();
  await p.waitForTimeout(1200);
  await openVideo();
  await watchToast();
  const emptyFile = await grab('markTxtBtn');
  assert.equal(emptyFile, 'NO BLOB', 'with no moments the file is not written at all: ' + JSON.stringify(String(emptyFile).slice(0, 120)));
  const said = await p.evaluate(() => T('No moments saved yet.'));
  const seenEmpty = await p.evaluate(() => window.__seen);
  assert.ok(seenEmpty.indexOf(said) >= 0, 'the app says it has no moments to write, in its own words: ' + JSON.stringify(seenEmpty));

  // Phase B: two moments on the card, then the store broken by another tab. A second page is its own read of the store,
  // so this phase does not inherit anything the empty-list phase left in memory.
  await seed({ vid00000001: [{ t: 5, name: 'intro' }, { t: 30, name: 'chorus' }] });
  const b = await c.newPage();
  await b.goto(p.url());
  await b.waitForTimeout(1600);
  await b.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await b.waitForTimeout(1600);
  const cardBefore = await b.evaluate(() => { const el = document.getElementById('markList'); return el ? el.textContent.replace(/\s+/g, ' ') : ''; });
  assert.ok(/0:05/.test(cardBefore) && /0:30/.test(cardBefore), 'the card shows the two moments before the damage: ' + JSON.stringify(cardBefore.slice(0, 120)));
  await p.evaluate(() => { localStorage.setItem('vp-marks.v1', '{{{ broken'); });
  await b.waitForTimeout(1600);
  await b.evaluate(() => {
    window.__seen = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s); }).observe(t, { childList: true, subtree: true, characterData: true });
  });
  const damagedFile = await b.evaluate(async () => {
    window.__blob = null;
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (bl) => { window.__blob = bl; return 'blob:x'; };
    document.getElementById('markTxtBtn').click();
    await new Promise(r => setTimeout(r, 700));
    URL.createObjectURL = orig;
    return window.__blob ? await window.__blob.text() : 'NO BLOB';
  });
  const cardAfter = await b.evaluate(() => { const el = document.getElementById('markList'); return el ? el.textContent.replace(/\s+/g, ' ') : ''; });
  await b.close();
  assert.ok(damagedFile !== 'NO BLOB', 'the moments file is still written when the store is broken mid-session: ' + JSON.stringify(String(damagedFile).slice(0, 120)));
  assert.ok(damagedFile.indexOf('0:05 intro') >= 0 && damagedFile.indexOf('0:30 chorus') >= 0, 'the file carries the moments the card is showing, so the two agree: ' + JSON.stringify(damagedFile) + ' card ' + JSON.stringify(cardAfter.slice(0, 120)));

  assert.deepEqual(errors, []);
  console.log('PASS the moments file on an empty list and on a store broken mid-session');
}).catch(e => { console.error(e); process.exitCode = 1; });
