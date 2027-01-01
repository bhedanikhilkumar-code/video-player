// Round 14907 (w11): every export that saves the card names the filter that hid the rows.
//
// History's text-file export built its file from histView() and never from the search, so a search that hid every row
// saved the hidden rows anyway and the toast said "History saved as a text file". Favourites and Watch later had passed
// libSearchNarrow5638 since round 5643 and the three .m3u chips since 7372; history was the one that did not.
//
// This is the one place the rule is tested for every export the library has, so the class cannot slip again:
//   - an export that saves what the card shows (text files, .m3u, the copy buttons, the playlist buttons) must refuse
//     when the filters hide every row, and say which list the filters emptied;
//   - an export that saves the whole store (the library backup) must still save every row with a filter on, because it is
//     not the card's view - blocking it would hide rows from a person's own backup.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const favs = [{ id: 'vid99100001', title: 'Fav one', at: Date.now() }];
  const later = [{ id: 'vid99100002', title: 'Later one', at: Date.now() }];
  const hist = [{ id: 'vid99100003', title: 'Seen one', ts: Date.now() }, { id: 'vid99100004', title: 'Seen two', ts: Date.now() - 60000 }];
  const hook = () => {
    var orig = URL.createObjectURL;
    URL.createObjectURL = function (b) { window.__blob = b; return orig.call(URL, b); };
  };
  await p.evaluate((D) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: D.f, later: D.l, hist: D.h }));
  }, { f: favs, l: later, h: hist });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1300);
  await p.evaluate(hook);
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(500);
  const state = await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const shown = (sel) => Array.prototype.filter.call(document.querySelectorAll(sel), (li) => li.style.display !== 'none').length;
    return { favs: (d.favs || []).length, later: (d.later || []).length, hist: (d.hist || []).length,
             favRows: shown('#favList li[data-vid]'), laterRows: shown('#laterList li[data-vid]'), histRows: shown('#histList li[data-vid]') };
  });
  assert.deepEqual(state, { favs: 1, later: 1, hist: 2, favRows: 0, laterRows: 0, histRows: 0 },
    'the stores still hold rows and the search hides all of them, got: ' + JSON.stringify(state));
  const press = async (id) => {
    await p.evaluate((bid) => {
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
      const e = document.getElementById('libError'); if (e) { e.textContent = ''; e.hidden = true; }
      window.__blob = null;
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
      const b = document.getElementById(bid);
      const d = b && b.closest('details'); if (d) d.open = true;
      if (b) b.click();
    }, id);
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const t = document.getElementById('vpToast');
      const e = document.getElementById('libError');
      return { toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
               err: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '',
               file: !!window.__blob };
    });
  };
  const GENERIC = 'The filters hide every video - nothing to save.';
  const cases = [
    ['favTxtBtn', 'toast', 'Nothing to save - the filters hide every video in Favourites.'],
    ['laterTxtBtn', 'toast', 'Nothing to save - the filters hide every video in Watch later.'],
    ['histTxtBtn', 'toast', 'Nothing to save - the filters hide every video in history.'],
    ['favM3uBtn330', 'err', GENERIC],
    ['laterM3uBtn330', 'err', GENERIC],
    ['histM3uBtn330', 'err', GENERIC],
    ['favCopyBtn', 'err', GENERIC],
    ['laterCopyBtn', 'err', GENERIC],
    ['histCopyBtn', 'err', GENERIC],
    ['favPlBtn', 'toast', GENERIC],
    ['laterPlBtn', 'toast', GENERIC]
  ];
  for (const [id, where, want] of cases) {
    const said = await press(id);
    assert.equal(said[where], want, id + ': the refusal names the filter, got: ' + JSON.stringify(said));
    assert.equal(said.file, false, id + ': no file is written over rows the card is hiding, got: ' + JSON.stringify(said));
  }
  // the other half of the rule: the whole-store backup is not the card's view, so a filter must not stop it or thin it
  await p.evaluate(() => {
    const m = document.getElementById('libBackupMsg'); if (m) m.textContent = '';
    window.__blob = null;
    try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
    const b = document.getElementById('backupNowBtn');
    const d = b && b.closest('details'); if (d) d.open = true;
    if (b) b.click();
  });
  await p.waitForTimeout(900);
  const backup = await p.evaluate(async () => {
    const m = document.getElementById('libBackupMsg');
    let body = null;
    if (window.__blob) { try { body = await window.__blob.text(); } catch (x) { body = 'ERR'; } }
    return { said: m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : '', body: body };
  });
  // the sentence a backup starts with is another lane's to word, so this asks it counted the store, not what it says first
  assert.ok(/Backup/.test(backup.said) && /1 favourite/.test(backup.said) && /History included: 2/.test(backup.said),
    'the library backup still saves every row with a search on, got: ' + JSON.stringify(backup.said));
  assert.ok(backup.body && backup.body.indexOf('vid99100003') >= 0 && backup.body.indexOf('vid99100001') >= 0,
    'the backup holds every row the search is hiding, got: ' + (backup.body ? backup.body.slice(0, 200) : 'no file'));
  // the sentence moves with the rows: a search that hides one of two history rows names how many the file holds
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [
      { id: 'vid99100021', title: 'Alpha seen', ts: Date.now(), t: 60, dur: 600 },
      { id: 'vid99100022', title: 'Beta seen', ts: Date.now() - 60000, t: 90, dur: 600 }] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await p.evaluate(hook);
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    const t = document.getElementById('vpToast'); if (t) t.textContent = '';
    window.__blob = null;
    try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
    const b = document.getElementById('histTxtBtn');
    const d = b && b.closest('details'); if (d) d.open = true;
    if (b) b.click();
  });
  await p.waitForTimeout(1000);
  const narrowed = await p.evaluate(async () => {
    const t = document.getElementById('vpToast');
    let f = null; if (window.__blob) { try { f = await window.__blob.text(); } catch (x) { f = 'ERR'; } }
    return { toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '', entries: f ? (f.match(/https:\/\//g) || []).length : null };
  });
  assert.equal(narrowed.entries, 1, 'the history file holds the one row on screen, got: ' + JSON.stringify(narrowed));
  assert.equal(narrowed.toast, 'History saved as a text file 1 of 2 videos - your search and filters narrow the file.',
    'and the sentence says what it left out, got: ' + JSON.stringify(narrowed));
  console.log('PASS round 14907: every export that saves the card names the filter, and the backup still saves the store');
});
