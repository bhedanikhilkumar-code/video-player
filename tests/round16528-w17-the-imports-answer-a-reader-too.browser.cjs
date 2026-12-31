// Round ROUNDNNN (lane w17): the playlist import and the history import answer a reader too.
// Round 16073 (w16) hushes every live region for 900 ms on a file pick, keeping only the local-file card's two lines and the
// toast. Kit 9 kept the lock card's, the moments import's and the queue import's answers. Two more cards answer a pick of
// their own in a region of their own, and neither goes through the toast: measured on the base with real picks, the playlist
// import's 'Imported playlist "list" with 2 videos.' (#plMsg) and the history import's "That is not a YouTube history file.
// Use watch-history.json from Google Takeout." (#hxSum) each landed while the region carried aria-live="off" and each region
// was put back to polite with the words already in it, so a reader heard neither.
//
// The pin carries the fix's own promise and the neighbour it must not break: both answers land in a region a reader is
// listening to, and the hush still quiets the counters a pick repaints.
// GUARD-BUDGET: 120 s - measured BUDGETNNN s on this box: one boot pair from the harness, two picks (a playlist and a file
// that is not a history file), each answer waited for rather than polled.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w17-pick2-'));
  const list = path.join(dir, 'list.m3u');
  const notHist = path.join(dir, 'history.json');
  fs.writeFileSync(list, '#EXTM3U\n#EXTINF:-1,First\nhttps://youtu.be/aaaaaaaaaaa\n#EXTINF:-1,Second\nhttps://youtu.be/bbbbbbbbbbb\n');
  fs.writeFileSync(notHist, JSON.stringify({ hist: [{ id: 'aaaaaaaaaaa', title: 'A' }] }, null, 2));

  const watch = (id) => p.evaluate((region) => {
    const el = document.getElementById(region);
    window.__w17 = [];
    if (!el) return false;
    new MutationObserver(() => {
      const t = (el.textContent || '').trim();
      if (!t) return;
      const last = window.__w17[window.__w17.length - 1];
      if (last && last.text === t) return;
      window.__w17.push({ text: t, live: el.getAttribute('aria-live'), muted: document.querySelectorAll('[data-r-storm-w16]').length });
    }).observe(el, { childList: true, characterData: true, subtree: true });
    return true;
  }, id);
  const landed = (id, re) => p.waitForFunction(([region, src]) => new RegExp(src).test((document.getElementById(region) || {}).textContent || ''), [id, re.source], { timeout: 40000 });
  const answered = async (id, re, what) => {
    const log = await p.evaluate(() => window.__w17);
    const hit = log.filter((x) => re.test(x.text));
    assert.equal(hit.length > 0, true, what + ' said its answer: ' + JSON.stringify(log.map((x) => x.text)));
    assert.equal(hit[0].live, null, what + ' answered in a region a reader is listening to; it landed while the region carried aria-live="' + hit[0].live + '"');
    const after = await p.evaluate((r) => (document.getElementById(r) || {}).getAttribute('aria-live'), id);
    assert.equal(after, null, what + ' left its region polite, it carried aria-live="' + after + '"');
    assert.equal(hit[0].muted > 20, true, 'the hush still quiets the counters it was built for - ' + hit[0].muted + ' region(s) were muted when ' + what + ' spoke');
  };

  // 1. the playlist import
  await p.evaluate(() => { const b = document.getElementById('plImportBtn'); if (b) b.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(300);
  assert.equal(await watch('plMsg'), true, 'premise: the playlists card has its own answer region');
  assert.equal(await p.evaluate(() => document.getElementById('plMsg').getAttribute('aria-live')), null, 'premise: that region is polite before the pick');
  const [pick] = await Promise.all([p.waitForEvent('filechooser'), p.click('#plImportBtn')]);
  await pick.setFiles(list);
  await landed('plMsg', /Imported playlist/);
  await p.waitForTimeout(200);
  await answered('plMsg', /Imported playlist/, 'the playlist import');

  // 2. the history import, given a file that is not a history file
  await p.evaluate(() => { const b = document.getElementById('hxBtn'); if (b) b.scrollIntoView({ block: 'center' }); });
  await p.click('#hxBtn');
  await p.waitForTimeout(400);
  assert.equal(await watch('hxSum'), true, 'premise: the history import has its own answer region');
  await p.setInputFiles('#hxFile', notHist);
  await landed('hxSum', /not a YouTube history file/);
  await p.waitForTimeout(200);
  await answered('hxSum', /not a YouTube history file/, 'the history import');
});
