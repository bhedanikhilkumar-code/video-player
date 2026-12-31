// Round 9762 (w2): every answer to Save on the smart-rule card lived in a toast - three refusals and the success - so the
// card looked untouched once it faded. Same shape as round 9761 in the cloze builder and 9759 in the workbench; the
// answers go in the card's own status line now, the one the preview already writes to.
//
// The rules are asserted in storage as well as in words, because a card that said "Rule saved." without saving would
// pass a message-only test. The duplicate case is the negative control for the name check, and the reload shows the rule
// outlives the page rather than the card's paint.
const assert = require('node:assert/strict');
const mk = (k, t, d) => ({ id: ('f' + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: d, ts: Date.now() - k * 60000 });

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [mk(1, 'alpha jazz mix', 300)], hist: [], favs: [mk(2, 'alpha blues', 200), mk(3, 'bravo jazz', 100)], later: [mk(4, 'charlie jazz hour', 900)] });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const msg = () => p.evaluate(() => (document.getElementById('smMsg262') || {}).textContent.replace(/\s+/g, ' ').trim());
  const saved = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-smart.v1') || '[]'); } catch (e) { return 'unreadable'; } });
  const fill = async (name, query) => {
    await p.evaluate(([n, q]) => {
      document.getElementById('smName262').value = n;
      document.getElementById('smSource262').value = 'all';
      document.getElementById('smQuery262').value = q;
    }, [name, query]);
    await p.waitForTimeout(150);
  };
  const click = async (id) => { await p.evaluate((i) => document.getElementById(i).click(), id); await p.waitForTimeout(600); };

  // The preview still works and says how many it found - the status line is shared, so this has to keep working.
  await fill('Jazz night', 'jazz');
  await click('smPreview262');
  assert.equal(await msg(), '3 matches. First 50 shown.', 'the preview still answers in the same line');

  // No name: refused, named, and nothing stored.
  await fill('   ', 'jazz');
  await click('smSave262');
  assert.equal(await msg(), 'Give this collection a name.', 'an empty name is named in the card');
  assert.deepEqual(await saved(), [], 'and nothing is stored');

  // A real rule: saved, and the card says so.
  await fill('Jazz night', 'jazz');
  await click('smSave262');
  assert.equal(await msg(), 'Rule saved.', 'a saved rule says so in the card');
  const after = await saved();
  assert.equal(after.length, 1, 'one rule is stored');
  assert.equal(after[0].name, 'Jazz night', 'with the name that was typed');

  // The same name again, different case: refused, and the stored rule is untouched.
  await fill('jazz NIGHT', 'jazz');
  await click('smSave262');
  assert.equal(await msg(), 'A rule with this name already exists.', 'a duplicate name is named in the card');
  assert.equal((await saved()).length, 1, 'and the stored rule is untouched');

  // And it outlives the page.
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1000);
  const listed = await p.evaluate(() => (document.getElementById('smSaved262') || {}).textContent.replace(/\s+/g, ' ').trim());
  assert.match(listed, /Jazz night/, 'the saved rule is listed after a reload: ' + listed);

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
