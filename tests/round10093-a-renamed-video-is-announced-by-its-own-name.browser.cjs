// Run: node tests/round10093-a-renamed-video-is-announced-by-its-own-name.browser.cjs
// Round 10093 (from w11's sweep): in a playlist's Videos box the row printed the person's own name for a video while the
// open button, the move arrows and the remove button all announced x.title || x.id - a name they never gave it. The name is
// worked out once in the row now and every label uses it, so the row and its labels cannot drift apart.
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
  await p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => /Show the videos in this playlist/.test(x.getAttribute('aria-label') || ''))[0];
    if (b) b.click();
  });
  await p.waitForTimeout(900);
  const row = await p.evaluate(() => ({
    title: (document.querySelector('.plv-title') || {}).textContent || '',
    labels: Array.prototype.slice.call(document.querySelectorAll('.plv-row button')).map(b => b.getAttribute('aria-label') || '')
  }));
  assert.equal(row.title, 'My own name', 'the row prints the name the person gave: ' + JSON.stringify(row.title));
  const wanted = [/^Play the playlist from this video: My own name/, /^Move up: My own name/, /^Move down: My own name/, /^Remove from playlist: My own name/];
  wanted.forEach((re, i) => {
    assert.ok(row.labels.some(l => re.test(l)), 'label ' + i + ' uses the same name: ' + JSON.stringify(row.labels));
  });
  assert.ok(row.labels.every(l => !/Old title/.test(l)), 'and no label announces the name the person replaced: ' + JSON.stringify(row.labels));

  // and the playlist's own text export, the other place in this surface that names a video in a file
  await p.evaluate(() => {
    window.__cap10093 = null;
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (!this.download) return orig.call(this);
      const href = this.href;
      fetch(href).then(r => r.text()).then(t => { window.__cap10093 = t; }).catch(() => {});
    };
  });
  await p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => /^Save as text file:/.test(x.getAttribute('aria-label') || ''))[0];
    if (b) b.click();
  });
  await p.waitForFunction(() => window.__cap10093);
  const text = await p.evaluate(() => window.__cap10093);
  assert.match(text, /1\. My own name\nhttps:\/\/youtu\.be\/aaaaaaaaaaa/, 'the text export carries the name the card shows: ' + JSON.stringify(text));
  assert.doesNotMatch(text, /Old title/, 'and not the name the person replaced: ' + JSON.stringify(text));

  assert.deepEqual(errors, []);
  console.log('PASS the row, its labels and the text export all use the name the person gave the video');
}).catch(e => { console.error(e); process.exitCode = 1; });
