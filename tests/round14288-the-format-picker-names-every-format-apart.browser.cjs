// The downloader's format picker is a select whose options come from whatever the server sent. Two things have to stay true
// for it to be usable without sight: no two options may read the same, and a server that sends no formats at all must still
// leave a picker that works. Measured on the page: two 1080p formats of different containers read "1080p mp4" and "1080p
// webm", a video-only 1080p reads "1080p mp4 + audio merge", and an empty list falls back to a single "Best available
// (auto)". This guard is a regression pin for both; there is no red on the base because nothing is broken, and it is shown
// able to fail by collapsing the option text in the app.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const open = async () => {
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('dl'); });
    await p.waitForTimeout(250);
  };
  const load = async (formats) => {
    await p.evaluate((fs) => {
      window.__vpWakeCfg8728 = { retryBase: 200 }; window.__n = 0;
      window.fetch = function (u, o) {
        var s = String(u), m = s.match(/\/tasks\/([^/?]+)/);
        if (m) return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ status: 'done', file: 'https://example.com/f.mp4', result: { title: 'T', duration: 30, formats: fs } }); }, text: function () { return Promise.resolve('{}'); } });
        return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ id: 't' + (++window.__n) }); }, text: function () { return Promise.resolve('{}'); } });
      };
      const inp = document.getElementById('dlUrl');
      inp.value = 'https://example.com/fmt'; inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('dlInfoBtn').click();
    }, formats);
    await p.waitForFunction(() => { const f = document.getElementById('dlFmt'); return !!(f && f.options.length); }, null, { timeout: 30000 });
    await p.waitForTimeout(300);
    return p.evaluate(() => {
      const f = document.getElementById('dlFmt');
      return { opts: [...f.options].map((o) => (o.textContent || '').trim()), disabled: f.disabled,
        status: (document.getElementById('dlStatus').textContent || '').trim() };
    });
  };

  await boot();
  await open();

  // 1. Three formats that could collide: two 1080p of different containers, one video-only 1080p.
  const many = await load([
    { id: 'f1', label: '1080p', ext: 'mp4', height: 1080, tbr: 2500, kind: 'video+audio' },
    { id: 'f2', label: '1080p', ext: 'webm', height: 1080, tbr: 1800, kind: 'video+audio' },
    { id: 'f3', label: '1080p', ext: 'mp4', height: 1080, tbr: 1400, kind: 'video' },
  ]);
  // The picker always leads with the automatic choice, then one option per format.
  assert.ok(/best available/i.test(many.opts[0]), 'the automatic choice comes first, got ' + JSON.stringify(many.opts));
  const formats = many.opts.slice(1);
  assert.equal(formats.length, 3, 'the three formats reach the picker, got ' + JSON.stringify(many.opts));
  assert.equal(new Set(many.opts).size, many.opts.length, 'no two options read the same, got ' + JSON.stringify(many.opts));
  for (const o of formats) {
    assert.ok(/\d+p/.test(o), 'every option names its resolution: ' + JSON.stringify(o));
    assert.ok(/mp4|webm/.test(o), 'and its container: ' + JSON.stringify(o));
  }
  assert.ok(many.opts.some((o) => /merge/.test(o)), 'a video-only format says it needs an audio merge: ' + JSON.stringify(many.opts));
  assert.equal(many.disabled, false, 'the picker is usable');

  // 2. A server that sends no formats at all.
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await open();
  const none = await load([]);
  assert.equal(none.opts.length, 1, 'an empty format list leaves one option, not none, got ' + JSON.stringify(none.opts));
  assert.ok(/best available/i.test(none.opts[0]), 'and it is the automatic choice, got ' + JSON.stringify(none.opts[0]));
  assert.equal(none.disabled, false, 'the picker still works with no formats');
  assert.ok(/ready/i.test(none.status), 'and the card says it is ready to download, got ' + JSON.stringify(none.status));

  console.log('many=' + JSON.stringify(many.opts) + ' none=' + JSON.stringify(none.opts));
  console.log('PASS the format picker names every format apart and still works with no formats at all');
});
