// Round 10048: the rendered sweep for the label class 10046 fixed in the source.
//
// A video can be renamed (customName480), and the row then prints the name the person chose. Five labels beside those
// rows were still built from (item.title || item.id), so a screen reader heard the original title or a bare eleven
// character id while the row on screen said the person's own name - the same defect three other lanes fixed tonight in
// the rate backlog, the feed toasts and the favourites dust list, each by computing the name once and letting the label
// use it.
//
// The five: the queue's Pick box (two places build it), the Start over and Queue chips on a library row, and the bare
// label on an up-next queue item. Driven with a renamed video in the library, and measured as the name a screen reader
// would receive - the aria-label - rather than the visible text.
const assert = require('node:assert/strict');

const VID = 'dQw4w9WgXcQ';
const GIVEN = 'My own name for this one';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // Seed a renamed video and boot again, the way a returning person's storage looks.
  await p.evaluate(({ vid, given }) => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', qPick: true, customNames480: { [vid]: given } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [{ id: vid, title: 'Original title', t: 30 }],
      favs: [{ id: vid, title: 'Original title' }],
      later: [{ id: vid, title: 'Original title' }],
      queue: [{ id: vid, title: 'Original title' }],
    }));
  }, { vid: VID, given: GIVEN });
  await boot();
  await p.waitForTimeout(1500);

  const out = await p.evaluate(() => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
    // Every control whose name should carry the video's name, whichever card built it.
    // Any label that names this video at all: the controls the five sites build, plus any other door that names it.
    const rows = [];
    for (const el of document.querySelectorAll('[aria-label]')) {
      const label = el.getAttribute('aria-label');
      const hit = /Original title|dQw4w9WgXcQ|My own name for this one/.test(label);
      if (!hit) continue;
      const row = el.closest('li, .lib-item, [data-vid]');
      rows.push({ label, row: row ? (row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) : null });
    }
    return rows;
  });

  assert.ok(out.length >= 3, 'the labelled controls are on the page (' + out.length + '): ' + JSON.stringify(out).slice(0, 300));
  const wrong = out.filter((r) => r.label.indexOf('My own name for this one') < 0);
  assert.deepEqual(wrong, [], 'every one of them names the video the way its row does: ' + JSON.stringify(out));
  assert.deepEqual(errors, []);
  console.log('PASS ' + out.length + ' labels carry the name the person gave: ' + JSON.stringify(out.map((r) => r.label)).slice(0, 240));
}).catch((e) => { console.error(e); process.exitCode = 1; });
