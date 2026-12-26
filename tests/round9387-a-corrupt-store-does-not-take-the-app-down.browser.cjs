// Round 9387: a corrupted store must not take the app down. Every store the app reads can hold something it did not
// write - invalid JSON, valid JSON of the wrong type, null, a value far larger than it expects - and a boot that dies
// or a surface that renders nothing because one key was unreadable is a person whose device is broken until they clear
// site data, with no idea why.
// Swept in full (nine stores, five kinds of damage, 45 combinations, recorded in the lane note): every one boots, no
// page error, every surface renders. This test keeps the three stores this lane owns or leans on in that state.
const assert = require('node:assert/strict');
const STORES = ['vp-lp-pos.v1', 'vp-library.v1', 'vp-prefs.v1'];
const DAMAGE = {
  'invalid json': '{broken',
  'a string where an object belongs': JSON.stringify('not an object'),
  'an array where an object belongs': JSON.stringify([1, 2, 3]),
  'null': 'null',
  'a value far larger than expected': JSON.stringify({ k: 'x'.repeat(300000) })
};
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const rows = [];
  await boot();
  for (const store of STORES) {
    for (const kind of Object.keys(DAMAGE)) {
      const errors = [];
      const onErr = (e) => errors.push(String((e && e.message) || e).slice(0, 90));
      p.on('pageerror', onErr);
      await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
      await p.evaluate(([s, v]) => { try { localStorage.setItem(s, v); } catch (e) { window.__setFailed = String(e).slice(0, 60); } }, [store, DAMAGE[kind]]);
      await p.reload();
      const booted = await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 25000 }).then(() => true).catch(() => false);
      await p.waitForTimeout(700);
      const surfaces = await p.evaluate(() => ({ ids: document.querySelectorAll('[id]').length, cards: document.querySelectorAll('.card, details').length }));
      p.off('pageerror', onErr);
      rows.push({ store: store, kind: kind, booted: booted, errors: errors.slice(0, 2), ids: surfaces.ids, cards: surfaces.cards });
      assert.equal(booted, true, 'the app boots with ' + store + ' holding ' + kind);
      assert.deepEqual(errors.slice(0, 2), [], 'and raises no page error for ' + store + ' holding ' + kind + ': ' + JSON.stringify(errors.slice(0, 2)));
      assert.ok(surfaces.ids > 1000, 'and builds its page for ' + store + ' holding ' + kind + ' (' + surfaces.ids + ' ids)');
      assert.ok(surfaces.cards > 20, 'and its cards are there for ' + store + ' holding ' + kind + ' (' + surfaces.cards + ')');
    }
  }
  console.log('PASS ' + rows.length + ' corrupted-store combinations boot, raise no page error and build the page :: ' + JSON.stringify(rows.map(r => r.store.replace('vp-', '').replace('.v1', '') + '/' + r.kind.slice(0, 14))));
}).catch(e => { console.error(e); process.exitCode = 1; });
