// Round 9810 (worker 5): the list copy buttons already say which list is empty - this holds that.
//
// An earlier measurement of mine said these seven were silent, and it was wrong: it watched the toast and they answer in
// the card instead. Measured at 390x900 with every list empty, each one writes its own sentence into the library card's
// error line (or the playlists card's message line) and leaves the clipboard alone:
//
//   contCopyBtn      "Nothing to continue yet. Watch any video for 10 seconds and it will wait for you here."
//   laterCopyBtn     "Nothing saved for later yet. Load a video and tap Watch later."
//   favCopyBtn       "No favourites yet. Load a video and tap Add to favourites."
//   histCopyBtn      "Videos you play will show up here."
//   favCopyRatedBtn  "No rated favourites to copy yet. Rate a video with the stars first."
//   copyQueueBtn     "Queue is empty. Add links with Add to queue."
//   plAllCopyBtn     "No saved playlists yet." (into the playlists card's own line)
//
// So the defect the player chips had is not here, and the guard is the point: a list copy with nothing in it must say
// which list is empty, in the card, in the person's words, and must not claim to have copied anything.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.evaluate(() => {
    if (window.vpExpandSection) document.querySelectorAll('section[id]').forEach((s) => { try { window.vpExpandSection(s.id); } catch (e) {} });
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
  });
  await p.waitForTimeout(700);

  const CASES = [
    ['contCopyBtn', /Nothing to continue yet/, 'libError'],
    ['laterCopyBtn', /Nothing saved for later yet/, 'libError'],
    ['favCopyBtn', /No favourites yet/, 'libError'],
    ['histCopyBtn', /Videos you play will show up here/, 'libError'],
    ['favCopyRatedBtn', /No rated favourites to copy yet/, 'libError'],
    ['copyQueueBtn', /Queue is empty/, 'libError'],
    ['plAllCopyBtn', /No saved playlists yet/, 'plMsg']
  ];
  for (const [id, want, where] of CASES) {
    assert.ok(await p.evaluate((x) => !!document.getElementById(x), id), 'premise: ' + id + ' is on the page');
    await p.evaluate(() => navigator.clipboard.writeText('<<SENTINEL9810>>'));
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
    await p.evaluate((x) => { const b = document.getElementById(x); b.scrollIntoView({ block: 'center' }); b.click(); }, id);
    await p.waitForTimeout(300);
    const seen = await p.evaluate((w) => {
      const el = document.getElementById(w);
      return { text: el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : null, hidden: el ? !!el.hidden : null,
        clip: null };
    }, where);
    assert.ok(seen.text, id + ' says something in ' + where + ' when its list is empty');
    assert.match(seen.text, want, id + ' names the empty list in the card (said: ' + seen.text + ')');
    assert.equal(seen.hidden, false, id + ' shows that line rather than setting it while hidden');
    const clip = await p.evaluate(() => navigator.clipboard.readText());
    assert.equal(clip, '<<SENTINEL9810>>', id + ' does not touch the clipboard when there is nothing to copy');
    const toast = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t && t.classList.contains('show') ? (t.textContent || '').trim() : ''; });
    assert.ok(!/Copied/i.test(toast), id + ' does not claim it copied anything (note said: ' + toast + ')');
  }
  console.log('ok: 7 list copy buttons with empty lists each name their own list in the card and leave the clipboard alone');
});
