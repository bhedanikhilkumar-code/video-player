// Round 12203: a store that could not be read says how to get the data back.
//
// When a saved store is damaged at load the app says so in one sentence, keeps the raw bytes when it can, and starts fresh:
// "Could not read your saved Library. Starting fresh. A copy was kept." True, and a dead end at the moment it matters most -
// the person has just lost their library and nothing says the app can take a backup file back in, which is the one route
// that returns the data.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    window.__seen = [];
    const start = () => {
      const t = document.getElementById('vpToast');
      if (!t) { setTimeout(start, 20); return; }
      new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s.slice(0, 240)); }).observe(t, { childList: true, subtree: true, characterData: true });
    };
    document.addEventListener('DOMContentLoaded', start);
    start();
  });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    // A store damaged the way a half-written or quota-truncated value is: the app cannot read it.
    localStorage.setItem('vp-library.v1', '{this is not json');
  });
  await boot();
  await p.waitForTimeout(3500);
  // The observed mutations, plus whatever the note element holds now: the boot note is raised on a timer, and on a loaded
  // box an observer can attach after it has already been written.
  const seen = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const now = t && t.textContent ? [t.textContent.replace(/\s+/g, ' ').trim().slice(0, 240)] : [];
    return window.__seen.concat(now).slice(0, 8);
  });
  const said = seen.join(' | ');
  assert.ok(said.indexOf('Could not read your saved Library') >= 0, 'the damage is reported at all: ' + JSON.stringify(seen));
  /* Stale pin (downloader): the notice used to send a person to "Import a backup". The app now names the place they
     actually go - "A copy was kept. You can put it back from Manage app storage." (15 places in the app carry that route
     name, measured on the tip). The claim this guard holds is that the notice says how the data can come back, so it
     accepts either route rather than the one word that moved. */
  assert.ok(/Import a backup|import a backup|Manage app storage/.test(said), 'the notice says how the data can come back: ' + JSON.stringify(seen));
  assert.deepEqual(errors, []);
  console.log('Round 12203: a store that could not be read says a backup can bring it back');
}).catch(e => { console.error(e); process.exitCode = 1; });
