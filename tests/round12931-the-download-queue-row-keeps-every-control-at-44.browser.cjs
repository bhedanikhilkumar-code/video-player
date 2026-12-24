// Round 12931 (worker 8): the download queue's rows carry a remove chip whose whole label is "x", and at 320 wide in Gujarati
// it measured 41x48 - three pixels under the 44 floor this lane holds every touch control to, on a phone, in the one row a
// person uses to take something out of the queue. The chip's own rule sets min-height only, so its width came from the label
// and the padding, which is a width that depends on the script the person reads in.
// Measured here at 320x568 in English and in Gujarati: every control inside a queued row must be at least 44 by 44.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const setLang = async (lang) => {
    await p.evaluate((lang) => { try { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.lang = lang; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); } catch (e) {} }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1200);
  };
  const queueOne = async () => {
    await p.evaluate(() => { const d = document.getElementById('dl'); if (d) { const det = d.closest('details'); if (det) det.open = true; } });
    await p.waitForTimeout(250);
    await p.fill('#dlUrl', 'https://example.com/clip.mp4');
    await p.click('#dlQAllBtn');
    await p.waitForFunction(() => document.querySelectorAll('#dlQ li').length > 0, null, { timeout: 6000 });
    await p.waitForTimeout(700);
  };
  const controls = () => p.evaluate(() => {
    const wrap = document.getElementById('dlQWrap');
    if (!wrap || wrap.hidden) return { hidden: true, rows: 0, small: [] };
    const rows = [...document.querySelectorAll('#dlQ li')];
    const small = [];
    rows.forEach((li, i) => [...li.querySelectorAll('button, a, input, select')].forEach(b => {
      const r = b.getBoundingClientRect();
      if (r.width < 1 && r.height < 1) return;
      if (r.width < 44 || r.height < 44) small.push({ row: i, ctrl: (b.getAttribute('aria-label') || b.textContent || b.tagName).toString().trim().slice(0, 22),
        w: Math.round(r.width), h: Math.round(r.height) });
    }));
    return { hidden: false, rows: rows.length, small };
  });
  await p.setViewportSize({ width: 320, height: 568 });
  await boot(); await p.waitForTimeout(600);
  for (const lang of ['en', 'gu']) {
    await setLang(lang);
    await queueOne();
    const m = await controls();
    assert.ok(!m.hidden && m.rows > 0, 'the download queue shows a row in ' + lang + ' (' + JSON.stringify(m) + ')');
    assert.deepEqual(m.small, [], 'every control in a download queue row is at least 44 by 44 at 320 wide in ' + lang + ' (' + JSON.stringify(m.small) + ')');
    console.log('PASS ' + lang + ' at 320x568: ' + m.rows + ' queue row(s), every control at least 44 by 44');
  }
});
