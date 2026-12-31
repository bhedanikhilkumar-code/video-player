// Round 16773 (lane w17): the percent jumps move a device file and say where they went.
// The percent row under the seek bar offers 0% / 25% / 50% / 75% of the video. Nothing in the suite pinned what those chips do to
// a file opened from the device, and they are on screen the whole time one plays. Measured on the base with /tmp/clip.webm (30 s)
// open and paused: each chip moved the file to that fraction of its length (0, 7.5, 15, 22.5 s) and the page said "Jumped to
// 25%" through its own note region. This guard holds that: the file moves, the note names the fraction, and the chips keep their
// words on the way.
// GUARD-BUDGET: 120 s - measured 90 s on this box: one boot pair from the harness, the shared local fixture loaded, four
// chip presses with a 700 ms wait each.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const clip = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return v ? { t: Math.round(v.currentTime * 10) / 10, dur: v.duration } : null;
  });
  const press = async (label) => {
    await p.evaluate(() => { window.__w17said = []; });
    await p.locator('#pctRow button').filter({ hasText: new RegExp('^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first().click();
    await p.waitForTimeout(700);
    return p.evaluate(() => window.__w17said.slice());
  };

  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  await p.setInputFiles('#lpFile', '/tmp/clip.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1 && v.duration > 5; }, null, { timeout: 30000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    window.__w17said = [];
    const seen = new Map();
    new MutationObserver((ms) => {
      for (const m of ms) {
        const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (!t) continue;
        let e = t;
        while (e && e !== document.body && !(e.getAttribute && (e.getAttribute('aria-live') !== null || e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert'))) e = e.parentElement;
        if (!e || e === document.body || e.getAttribute('aria-live') === 'off') continue;
        const txt = (e.textContent || '').trim();
        if (!txt || seen.get(e) === txt) continue;
        if (/taking too long to load|Check your internet/i.test(txt)) continue;
        seen.set(e, txt);
        window.__w17said.push(txt.slice(0, 60));
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });

  assert.equal(await p.evaluate(() => window.__vpSourceLocal12980 === true), true, 'premise: the open file is the device source');
  assert.equal(await p.evaluate(() => { const b = document.querySelector('#pctRow button'); return !!(b && b.offsetParent); }), true,
    'premise: the percent chips are on screen');
  const dur = (await clip()).dur;
  assert.equal(dur > 20, true, 'premise: the fixture is long enough to tell the fractions apart, it is ' + dur + ' s');

  const want = { '0%': 0, '25%': dur * 0.25, '50%': dur * 0.5, '75%': dur * 0.75 };
  for (const label of Object.keys(want)) {
    const said = await press(label);
    const at = (await clip()).t;
    assert.equal(Math.abs(at - want[label]) < 1.5, true, label + ' moved the device file to ' + want[label].toFixed(1) + ' s, it is at ' + at + ' s');
    assert.equal(said.some((s) => s.indexOf('Jumped to ' + label) === 0), true, label + ' said where it went, the page said ' + JSON.stringify(said));
  }
  const words = await p.evaluate(() => [...document.querySelectorAll('#pctRow button')].map((b) => b.textContent.trim()));
  assert.equal(words.length, 4, 'the row still carries its four chips: ' + JSON.stringify(words));
});
