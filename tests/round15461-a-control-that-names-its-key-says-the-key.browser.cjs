// GUARD-BUDGET: 60 s - measured against a 5 s default; it reads the controls that name a key and the shortcut attribute.
// Run: node tests/round15461-a-control-that-names-its-key-says-the-key.browser.cjs
// Round 15461 (w16): a control whose own name says "Hide with the ` key" carried no aria-keyshortcuts, so a screen reader
// read the sentence as prose and never offered the key as a shortcut. Every visible control that names a key now says
// which key it is in the attribute assistive tech reads.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });
  await boot();
  await p.locator('#lpFile').setInputFiles([mk('a.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(800);

  const rows = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('button, [role="button"], a[href]').forEach((e) => {
      const r = e.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) return;
      const name = (e.getAttribute('aria-label') || e.innerText || e.getAttribute('title') || '').trim().replace(/\s+/g, ' ');
      if (!/(?:with the|press)\s+`?[A-Za-z`]`?\s+key/i.test(name)) return;
      out.push({
        id: e.id || e.className.toString().slice(0, 16),
        name: name.slice(0, 70),
        ks: e.getAttribute('aria-keyshortcuts'),
      });
    });
    return out;
  });

  assert.ok(rows.length > 0, 'the page draws at least one control whose name names a key, found ' + rows.length);
  const missing = rows.filter((r) => !r.ks || !r.ks.trim());
  assert.deepEqual(missing, [], 'every control that names a key says which key it is, missing: ' + JSON.stringify(missing));

  for (const r of rows) {
    const named = (r.name.match(/(?:with the|press)\s+`?([A-Za-z`])`?\s+key/i) || [])[1];
    if (named) {
      assert.ok(r.ks.toLowerCase().indexOf(named.toLowerCase()) >= 0, 'the key it names is the key it declares (' + r.id + ': "' + r.name + '" vs aria-keyshortcuts="' + r.ks + '")');
    }
  }

  console.log('PASS round15461: ' + rows.length + ' control(s) that name a key declare it - ' + JSON.stringify(rows.map((r) => r.id + '=' + r.ks)));
});
