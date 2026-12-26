// Run: node tests/round11791-the-json-export-carries-the-name-the-person-gave.browser.cjs
//
// Round 11791 (playlists lane): round 10093 fixed the playlist's text export, which wrote the stored title while the card
// shows the name the person gave the video - "an export of a renamed playlist carried names the app itself no longer
// shows". The JSON export beside it, the chip the app's own Import playlist reads back, was left as it was: it maps
// x.title and never asks customName480. So the one file meant to be a backup carries the name the person replaced.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, customNames480: { aaaaaaaaaaa: 'My own name' } }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Seed', items: [{ id: 'aaaaaaaaaaa', title: 'Old title' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  // Capture what the chip downloads instead of letting the browser save it.
  await p.evaluate(() => {
    window.__capExport = null;
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (!this.download) return orig.call(this);
      const href = this.href;
      fetch(href).then(r => r.text()).then(t => { window.__capExport = t; }).catch(() => {});
    };
  });
  const pressed = await p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => (x.textContent || '').trim() === 'Export')[0];
    if (!b) return 'no Export chip'; b.click(); return 'clicked';
  });
  assert.equal(pressed, 'clicked', 'the playlist card has its Export chip');
  for (let i = 0; i < 40 && !(await p.evaluate(() => window.__capExport)); i++) await p.waitForTimeout(100);
  const raw = await p.evaluate(() => window.__capExport);
  assert.ok(raw, 'the chip downloaded a file');
  const data = JSON.parse(raw);
  assert.equal(data.name, 'Seed', 'the file names the playlist: ' + JSON.stringify(data.name));
  assert.equal(data.items.length, 1, 'and carries its one video');
  assert.equal(data.items[0].id, 'aaaaaaaaaaa', 'by its real id');
  assert.equal(data.items[0].title, 'My own name',
    'and by the name the person gave it, not the title it had before they renamed it: ' + JSON.stringify(data.items[0].title));

  assert.deepEqual(errors, []);
  console.log('PASS the JSON export carries the name the person gave the video');
}).catch(e => { console.error(e); process.exitCode = 1; });
