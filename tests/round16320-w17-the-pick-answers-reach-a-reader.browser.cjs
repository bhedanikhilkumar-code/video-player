// Round 16320 (lane w17): a card's answer to a file you picked reaches a reader.
// Round 16073 (w16) hushes every live region for 900 ms on a file pick, so one source change does not repaint
// seventy-eight status lines at a reader. It keeps the local-file card's two lines and the toast. But three cards answer a
// pick of their own in a region of their own, inside that same window: measured on the base with real picks, the lock
// card's "Locked backup saved (backup.locked.json)..." (#lockMsg322), the moments import's "Added 2 moments."
// (#markPasteMsg) and the queue import's "Added 2 to the queue." (#plPasteMsg) each landed while the region carried
// aria-live="off", and each region was put back to polite afterwards with the words already in it - a live region announces
// a change it is in the page for, so a reader heard none of the three.
//
// The pin carries the fix's own promise and the neighbour it could break: each answer lands in a region a reader is
// listening to, and the hush still quiets the cards it was built for (the counters a pick repaints stay muted while the
// answer is spoken).
// GUARD-BUDGET: 180 s - measured 35 s on this box: one boot pair from the harness, one link boot so the moments
// import has a video, then three picks (lock, moments, queue) each waited for rather than polled.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w17-pick-'));
  const moments = path.join(dir, 'moments.txt');
  const queue = path.join(dir, 'queue.txt');
  const backup = path.join(dir, 'backup.json');
  fs.writeFileSync(moments, 'My test video\nhttps://youtu.be/dQw4w9WgXcQ\n0:12 Intro here\n1:23 Chorus\n'
    + '\nOther video\nhttps://youtu.be/aaaaaaaaaaa\n0:30 something\n');
  fs.writeFileSync(queue, 'https://youtu.be/aaaaaaaaaaa\nhttps://youtu.be/bbbbbbbbbbb\n');
  fs.writeFileSync(backup, JSON.stringify({ queue: [{ id: 'abc', title: 'Test video' }], favourites: [], settings: { theme: 'light' } }, null, 2));

  // watch one card's own answer region from before the press: the aria-live it carries the moment the words land, and how
  // many regions the hush is holding quiet at that moment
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
    assert.equal(hit[0].muted > 20, true, 'the hush still quiets the cards it was built for - ' + hit[0].muted + ' region(s) were muted when ' + what + ' spoke');
  };
  const scrollTo = async (id) => { await p.evaluate((i) => { const e = document.getElementById(i); if (e) e.scrollIntoView({ block: 'center' }); }, id); await p.waitForTimeout(250); };

  // a video in the link, so the moments import has somewhere to put a moment
  await p.goto(origin + '/?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);

  // 1. the lock card
  await scrollTo('lockCard322');
  if (!await p.evaluate(() => !!(document.getElementById('lockCard322') || {}).open)) await p.click('#lockSum322');
  await p.waitForTimeout(250);
  assert.equal(await watch('lockMsg322'), true, 'premise: the lock card has its own answer region');
  assert.equal(await p.evaluate(() => document.getElementById('lockMsg322').getAttribute('aria-live')), null, 'premise: that region is polite before the pick');
  await p.fill('#lockPass322', 'correct horse battery');
  const [lPick] = await Promise.all([p.waitForEvent('filechooser'), p.click('#lockGo322')]);
  await lPick.setFiles(backup);
  await landed('lockMsg322', /Locked backup saved/);
  await p.waitForTimeout(200);
  await answered('lockMsg322', /Locked backup saved/, 'the lock card');

  // 2. the moments import
  await scrollTo('markPasteSum');
  if (!await p.evaluate(() => !!(document.getElementById('markPasteBox') || {}).open)) await p.click('#markPasteSum');
  await p.waitForTimeout(250);
  assert.equal(await watch('markPasteMsg'), true, 'premise: the moments card has its own answer region');
  const [mPick] = await Promise.all([p.waitForEvent('filechooser'), p.click('#markFileBtn')]);
  await mPick.setFiles(moments);
  await landed('markPasteMsg', /Added 2 moments/);
  await p.waitForTimeout(200);
  await answered('markPasteMsg', /Added 2 moments/, 'the moments import');

  // 3. the queue text import
  await scrollTo('queueTxtImportBtn');
  assert.equal(await watch('plPasteMsg'), true, 'premise: the queue box has its own answer region');
  const [qPick] = await Promise.all([p.waitForEvent('filechooser'), p.click('#queueTxtImportBtn')]);
  await qPick.setFiles(queue);
  await landed('plPasteMsg', /Added 2 to the queue/);
  await p.waitForTimeout(200);
  await answered('plPasteMsg', /Added 2 to the queue/, 'the queue import');
});
