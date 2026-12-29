const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, origin }) => {
// Round 3519: a native modal dialog keeps the page inert, but Chrome still moves focus to the document body for
// one Tab press past the last control. The focus ring vanishes for that press and the dialog reads as left
// behind. It showed up in the passport review and the mini sleep sheet. Both keep Tab inside now.

async function tabAround(dlgId, presses) {
  const seen = [];
  for (let i = 0; i < presses; i++) {
    await p.keyboard.press('Tab');
    await p.waitForTimeout(60);
    const s = await p.evaluate(id => {
      const d = document.getElementById(id);
      const a = document.activeElement;
      return { open: d ? (d.open !== undefined ? d.open : !d.hidden) : false, inside: d ? d.contains(a) : false, act: a ? (a.id || a.tagName) : null };
    }, dlgId);
    seen.push(s.act);
    if (s.open && !s.inside) return { left: (i + 1) + ': ' + s.act, seen };
    if (!s.open) return { closed: (i + 1), seen };
  }
  return { left: null, seen };
}

await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
await p.goto(origin + '?cb=r3519', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__vpMainOk325);
await p.waitForTimeout(600);

// 1. The passport review, opened by importing a real passport file through its own file input.
// Round 8524: this imported '/tmp/w4-passport.json', a file nothing in the repo creates, so the test could
// not start anywhere else. It now makes its own passport the way a person does: load a clip, save
// something for it, press Export passport, and hand the file it produces back through the import input.
// Round 8524: this imported '/tmp/w4-passport.json', a file nothing in the repo creates, so the test could
// not start anywhere else. It writes a passport of the shape the app exports (kind, version, an 11-character
// id) into its own temp dir and imports that. The export path has its own tests; what this one needs is a
// valid file to open the review with.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const passportJson = JSON.stringify({ kind: 'vp-video-passport', v: 1, id: 'dQw4w9WgXcQ', title: 'Sample passport', saved: new Date().toISOString(), note: 'A note the passport carries.' });
const passportFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'r3519-')), 'passport.json');
fs.writeFileSync(passportFile, passportJson);
await p.setInputFiles('#passImpFile449', passportFile);
await p.waitForTimeout(1400);
const pass = await p.evaluate(() => { const d = document.getElementById('passportReview453'); return d ? { open: d.open, focusables: d.querySelectorAll('button:not([disabled]), input:not([disabled])').length } : null; });
assert.ok(pass && pass.open, 'the passport review did not open');
const passTabs = await tabAround('passportReview453', pass.focusables + 3);
assert.equal(passTabs.left, null, 'in the passport review, Tab leaves the dialog - ' + passTabs.left + ' (order: ' + passTabs.seen.join(' > ') + ')');
await p.keyboard.press('Escape');
await p.waitForTimeout(600);
assert.equal(await p.evaluate(() => !!document.getElementById('passportReview453')), false, 'Escape no longer cancels the passport review');

// 2. The mini sleep sheet. Its real trigger is the mini player's sleep chip in compact size, which needs a video
// docked from YouTube; opened here the way the chip opens it, so what is measured is the dialog itself.
const sleep = await p.evaluate(() => {
  const d = document.getElementById('miniSleepSheet3390');
  if (!d) return null;
  document.getElementById('miniSleepTitle3390').textContent = 'Sleep timer';
  d.showModal();
  d.querySelector('#miniSleepMinus3390').focus();
  return { open: d.open, focusables: d.querySelectorAll('button:not([disabled]), input:not([disabled])').length };
});
assert.ok(sleep && sleep.open, 'the mini sleep sheet did not open');
const sleepTabs = await tabAround('miniSleepSheet3390', sleep.focusables + 3);
assert.equal(sleepTabs.left, null, 'in the mini sleep sheet, Tab leaves the dialog - ' + sleepTabs.left + ' (order: ' + sleepTabs.seen.join(' > ') + ')');

assert.deepEqual(errors, []);
console.log('PASS: the passport review and the mini sleep sheet keep Tab inside themselves instead of dropping the focus ring on the page body for a press.');
});
