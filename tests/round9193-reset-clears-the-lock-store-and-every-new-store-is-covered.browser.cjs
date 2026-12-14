// Round 9193: Reset to default clears the screen-lock store, and a new store cannot slip past the list.
//
// The reset clears the stores named in its own list, and that list has been extended by hand four times
// for the same fault: a store added later survived a full reset (rounds 6013, 8156, 8212, and this one).
// Round 9193 found the fifth by driving it: with six stores seeded and the confirm accepted, five
// cleared and vp-lock288.v1 - the screen-lock card's store - was still there.
//
// Two things here. The live half proves the lock store goes with the rest. The static half is the guard
// that stops a sixth: every vp-* key the code writes with a literal name must be one the reset clears or
// one this file names with a reason, and an exemption that stops matching the code fails too.
//
// An exemption marked "known gap" is a decision still open, written down instead of left invisible.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function resetList() {
  let found = new Set();
  const re = /(?:var|const|let)\s+KEYS\s*=\s*\[/g;
  let m;
  while ((m = re.exec(src))) {
    const end = src.indexOf('];', m.index + m[0].length);
    const body = src.slice(m.index + m[0].length, end);
    const keys = new Set((body.match(/"(vp-[A-Za-z0-9._-]+)"/g) || []).map((s) => s.slice(1, -1)));
    if (keys.has('vp-prefs.v1') && keys.has('vp-favsort.v1')) found = keys;
  }
  return found;
}

function writtenKeys() {
  const out = new Set();
  let m;
  const re1 = /localStorage\.setItem\(\s*"(vp-[A-Za-z0-9._-]+)"/g;
  while ((m = re1.exec(src))) out.add(m[1]);
  const re2 = /(?:var|const|let)\s+(?:KEY|LK|PK)\s*=\s*"(vp-[A-Za-z0-9._-]+)"/g;
  while ((m = re2.exec(src))) out.add(m[1]);
  return out;
}

// Content and transient stores: cleared reset would destroy something the reader made, or the value is
// not a choice at all. One reason each, because a bare name here is how the last five got missed.
const KEPT = {
  'vp-library.v1': 'content: favourites, watch later, history and playlists',
  'vp-activity.v1': 'content: the activity log',
  'vp-archive388.v1': 'content: archived items',
  'vp-stats.v1': 'content: watch statistics',
  'vp-recall.v1': 'content: spaced-repetition state',
  'vp-rate.v1': 'content: the ratings the reader gave',
  'vp-saved-searches.v1': 'content: searches they saved',
  'vp-media-shelf346.v1': 'content: the media shelf',
  'vp-tips.v1': 'content: which tips were shown',
  'vp-tour.v1': 'transient: the tour was already taken',
  'vp-goal-cheer.v1': 'transient: a one-off cheer already shown',
  'vp-later-nudge.v1': 'transient: a one-off nudge already shown',
  'vp-lang-offer.v1': 'transient: the language offer was answered',
  'vp-offline-told.v1': 'transient: a one-off notice already shown',
  'vp-a2hs.v1': 'transient: the add-to-home-screen hint was dismissed',
  'vp-nowplaying.v1': 'transient: a per-tab token, not a choice',
  'vp-dl-req.v1': 'derived: which download request produced which file, written again by the next download',
};

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  const reset = resetList();
  const written = writtenKeys();
  assert.ok(reset.size > 50, 'the reset list was found (' + reset.size + ' keys)');
  const uncovered = [...written].filter((k) => !reset.has(k) && !KEPT[k]).sort();
  assert.deepEqual(uncovered, [], 'every store the code writes is cleared by the reset or named with a reason');
  const stale = Object.keys(KEPT).filter((k) => !written.has(k));
  assert.deepEqual(stale, [], 'no exemption is left behind by code that moved');

  // The live half: seed the lock store beside a few the reset already covered, confirm the dialog, and
  // check the lock store is gone.
  await p.evaluate(() => {
    localStorage.setItem('vp-lock288.v1', JSON.stringify({ on: true, code: '1234' }));
    localStorage.setItem('vp-suboff314.v1', JSON.stringify({ 'a|1|2': 2.5 }));
    localStorage.setItem('vp-lp.v1', JSON.stringify({ gain: 150, rate: 1.25 }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  await p.evaluate(() => { const b = document.getElementById('resetAllBtn'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(700);
  const ask = await p.evaluate(() => {
    const d = document.getElementById('vpAskBg');
    if (!d || d.hidden) return null;
    return Array.from(d.querySelectorAll('button')).map((b) => b.textContent.trim());
  });
  assert.ok(ask && ask.length, 'the confirm dialog opened (' + JSON.stringify(ask) + ')');
  await p.evaluate(() => {
    const d = document.getElementById('vpAskBg');
    const bs = Array.from(d.querySelectorAll('button'));
    bs[bs.length - 1].click();
  });
  await p.waitForTimeout(1500);

  const after = await p.evaluate(() => ({
    lock: localStorage.getItem('vp-lock288.v1'),
    suboff: localStorage.getItem('vp-suboff314.v1'),
    lp: localStorage.getItem('vp-lp.v1'),
  }));
  assert.equal(after.lock, null, 'the lock store is cleared by the reset');
  assert.equal(after.suboff, null, 'and the subtitle-timing store beside it');
  assert.ok(!/"gain":150/.test(after.lp || ''), 'and the local player store is back to its defaults');

  assert.deepEqual(errors, []);
  console.log('PASS the reset clears the lock store, and every store the code writes is covered');
}).catch((e) => { console.error(e); process.exitCode = 1; });
