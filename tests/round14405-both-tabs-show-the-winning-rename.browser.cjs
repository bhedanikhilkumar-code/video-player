// Round 14405 (w12): two simultaneous edits to the same saved video name.
const assert = require('node:assert/strict');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(require('node:path').join(__dirname, '..'));
const id = 'ccccccccccc';
const ready = async p => {
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; const c = document.querySelector('#controls'); c.hidden = false; c.style.display = 'flex'; });
};
const read = p => p.evaluate(id => ({
  stored: JSON.parse(localStorage.getItem('vp-prefs.v1')).customNames480?.[id] ?? null,
  painted: document.querySelector('#histList').textContent.replace(/\s+/g, ' ').trim().slice(0, 240),
  notes: window.renameProbe?.notes || [],
  writes: window.renameProbe?.writes || [],
  events: window.renameProbe?.events || []
}), id);
const type = async (p, name) => {
  await p.locator('#histList button[aria-label^="Rename video"]').first().evaluate(b => b.click());
  await p.locator('#vpAskBg input:visible').fill(name);
};
const save = p => p.locator('#vpAskBg').getByRole('button', { name: 'Save', exact: true }).evaluate(b => b.click());
(async () => {
  await harness(async ({ p, c, origin }) => {
    await fake.install(p);
    await p.evaluate(id => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id, title: 'Gamma' }] }));
    }, id);
    await p.reload({ waitUntil: 'domcontentloaded' }); await ready(p);
    const b = await c.newPage(); await fake.install(b);
    await b.goto(origin, { waitUntil: 'domcontentloaded', timeout: 60000 }); await ready(b);
    const tabs = [p, b], names = ['NameA', 'NameB'];
    for (const q of tabs) {
      assert.match((await read(q)).painted, /Gamma/);
      await q.evaluate(id => {
        const key = 'vp-prefs.v1';
        const name = v => JSON.parse(v || '{}').customNames480?.[id];
        const probe = window.renameProbe = { writes: [], events: [], notes: [] };
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          const ret = write.call(this, k, v);
          if (this === localStorage && k === key && name(v)) probe.writes.push(name(v));
          return ret;
        };
        window.addEventListener('storage', e => {
          if (e.isTrusted && e.key === key && name(e.newValue)) probe.events.push(name(e.newValue));
        });
        new MutationObserver(() => {
          const note = document.querySelector('#vpToast.show')?.textContent.trim();
          if (note && probe.notes.at(-1) !== note) probe.notes.push(note);
        }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
      }, id);
    }
    await type(p, names[0]); await type(b, names[1]);
    // Both dialogs hold a different typed name before either real Save handler runs.
    await Promise.all(tabs.map(save));
    await Promise.all(tabs.map(q => q.waitForFunction(() => window.renameProbe.writes.length && window.renameProbe.events.length)));
    await Promise.all(tabs.map(q => q.waitForFunction(() => window.renameProbe.notes.some(n =>
      n === 'Renamed.' || n === 'The name changed in another tab.'), null, { timeout: 5000 })));
    const state = await Promise.all(tabs.map(read));
    assert.ok(names.includes(state[0].stored), 'one of the submitted names won');
    const winner = names.indexOf(state[0].stored), loser = 1 - winner;
    const result = JSON.stringify(state);
    console.log(result);
    for (let i = 0; i < 2; i++) {
      assert.ok(state[i].writes.includes(names[i]), 'both local writes reached Storage.setItem: ' + result);
      assert.ok(state[i].events.includes(names[1-i]), 'both tabs received the native event: ' + result);
      assert.equal(state[i].stored, names[winner], 'both tabs read the same winner: ' + result);
    }
    assert.ok(state[loser].painted.includes(names[winner]) && !state[loser].painted.includes(names[loser]),
      'the losing tab must paint the stored winner before reload: ' + result);
    assert.ok(state[winner].painted.includes(names[winner]), 'the winner paints its name: ' + result);
    assert.ok(state[winner].notes.includes('Renamed.'), 'the winning write is confirmed: ' + result);
    assert.ok(!state[loser].notes.includes('Renamed.'), 'the losing tab never confirms its superseded write: ' + result);
    assert.ok(state[loser].notes.includes('The name changed in another tab.'), 'the losing tab explains the change: ' + result);
    for (const q of tabs) {
      await q.reload({ waitUntil: 'domcontentloaded' }); await ready(q);
      assert.ok((await read(q)).painted.includes(names[winner]), 'the stored winner still paints after reload');
    }
    console.log('PASS the stored winner paints in both tabs, only the winner confirms, and the name survives reload');
  });
})().catch(e => { console.error(e); process.exitCode = 1; });
