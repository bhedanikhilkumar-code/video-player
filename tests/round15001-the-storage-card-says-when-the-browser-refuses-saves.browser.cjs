// Round 15001 (w31): the storage card says when the browser is refusing new saves, instead of "Plenty of room".
//
// Measured on the base at 390x844: with the app's own stores at 4.2 KB and the rest of this site's 5 MB taken by other
// keys, the card read "Used by this app: 4.2 KB (0%) of about 5 MB" and then "Plenty of room." - while a probe setItem
// in the same page threw QuotaExceededError. The card exists to answer "is there room", and at the one moment it
// mattered it answered wrong. navigator.storage.estimate() cannot answer it (measured in that same store: 221,184 bytes
// used of 10.7 GB - IndexedDB only), so the card has to try a write.
//
// The guard fills the site's storage until the browser refuses a write, opens the card, and pins what it says: the size
// line is still the app's own size at 0%, the verdict no longer claims room, and it says the browser is refusing saves.
// Then it clears the foreign keys, opens the card again, and pins that "Plenty of room." comes back.
// GUARD-BUDGET: 150 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.waitForTimeout(1200);

    const readCard = () => p.evaluate(() => {
      const e = document.getElementById('storChkPanel');
      return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '[missing]';
    });
    const closeCard = async () => {
      await p.evaluate(() => {
        const panel = document.getElementById('storChkPanel');
        if (panel && !panel.hidden) document.getElementById('storChkBtn').click();
      });
      await p.waitForTimeout(300);
    };
    const openCard = async () => {
      await closeCard();
      await p.evaluate(() => document.getElementById('storChkBtn').click());
      await p.waitForTimeout(600);
      return readCard();
    };

    // A healthy store first: the card says there is room, as it always did.
    const healthy = await openCard();
    assert.match(healthy, /Used by this app: [\d.]+ [KM]B/, 'a readable store still measures the app: ' + JSON.stringify(healthy.slice(0, 200)));
    assert.match(healthy, /Plenty of room\./, 'a store with room left reads as having room: ' + JSON.stringify(healthy.slice(0, 240)));
    assert.doesNotMatch(healthy, /refusing new saves/, 'a store that takes writes does not claim it refuses them: ' + JSON.stringify(healthy.slice(0, 240)));
    await closeCard();

    // Now fill this site's storage until the browser itself refuses a write. The keys are not the app's (zz-), so the
    // size line the card shows stays the app's own 4.2 KB at 0% - which is exactly the state the old verdict lied in.
    const fill = await p.evaluate(() => {
      // Fill in shrinking chunks: a full store still takes a few characters, so stopping at the first refused 2000-char
      // write would leave a couple of thousand characters of slack and the small probe below would go through.
      let refused = false;
      for (const size of [200000, 20000, 2000, 200, 20, 2]) {
        for (let i = 0; i < 300; i++) {
          try { localStorage.setItem('zz-fill-' + size + '-' + i, 'x'.repeat(size)); } catch (e) { refused = true; break; }
        }
      }
      // The app's own smallest save is about a hundred characters (one favourite row measured at 98), so that is what
      // has to be refused before this guard can call the store full.
      let probe = 'ok';
      try { localStorage.setItem('zz-probe', 'x'.repeat(100)); localStorage.removeItem('zz-probe'); } catch (e) { probe = e.name; }
      const total = Object.keys(localStorage).reduce((a, k) => a + (localStorage.getItem(k) || '').length, 0);
      return { refused, probe, total, keys: Object.keys(localStorage).length };
    });
    assert.equal(fill.probe, 'QuotaExceededError', 'the guard has to be run on a store that really refuses writes: ' + JSON.stringify(fill));
    assert.ok(fill.total > 4000000, 'the store is filled to the browser limit: ' + JSON.stringify(fill));

    const full = await openCard();
    assert.match(full, /Used by this app: [\d.]+ [KM]B/, 'the size line still measures the app: ' + JSON.stringify(full.slice(0, 220)));
    assert.match(full, /\(0%\)/, 'the app\'s own share is still 0% here - the verdict must not be read off it: ' + JSON.stringify(full.slice(0, 220)));
    assert.doesNotMatch(full, /Plenty of room/, 'a store that refuses every write must not say there is plenty of room: ' + JSON.stringify(full.slice(0, 260)));
    assert.match(full, /refusing new saves/, 'the card says the browser is refusing new saves: ' + JSON.stringify(full.slice(0, 260)));
    assert.match(full, /Export a backup/, 'the card says what to do first: ' + JSON.stringify(full.slice(0, 260)));

    // Clearing the other data puts the card back to its usual verdict.
    await p.evaluate(() => {
      Object.keys(localStorage).filter((k) => k.indexOf('zz-') === 0).forEach((k) => localStorage.removeItem(k));
    });
    const freed = await openCard();
    assert.match(freed, /Plenty of room\./, 'with the other data gone the card says there is room again: ' + JSON.stringify(freed.slice(0, 240)));
    assert.doesNotMatch(freed, /refusing new saves/, 'and it stops saying writes are refused: ' + JSON.stringify(freed.slice(0, 240)));

    console.log('PASS storage-card-refused-saves: healthy -> ' + JSON.stringify(healthy.slice(0, 120)) +
      ' | full (' + fill.total + ' chars, probe ' + fill.probe + ') -> ' + JSON.stringify(full.slice(0, 200)) +
      ' | freed -> ' + JSON.stringify(freed.slice(0, 120)));
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
