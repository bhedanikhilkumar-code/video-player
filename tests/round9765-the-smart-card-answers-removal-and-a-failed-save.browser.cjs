// Round 9765 (w2): batch two of the toast sweep. Two more answers on the smart-rule card lived in toasts while the card
// owned a status line: "Rule removed." and the storage failure behind Save. Both answer in the card now.
//
// One answer on this card deliberately stays a toast: "{n} appended. {m} did not fit." carries an Undo chip, and an undo
// has to live where a person can reach it. That exception is recorded in the lane notes and is why the gate check exempts
// undo toasts rather than banning every toast in a card.
//
// The failed save is measured by making storage throw, so the sentence is real rather than assumed, and the rule list is
// read beside every sentence - a card that said "Could not save" while saving anyway would fail.
const assert = require('node:assert/strict');
const mk = (k, t, d) => ({ id: ('f' + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: d, ts: Date.now() - k * 60000 });

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [], hist: [], favs: [mk(2, 'alpha blues', 200), mk(3, 'bravo jazz', 100)], later: [mk(4, 'charlie jazz hour', 900)] });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const msg = () => p.evaluate(() => (document.getElementById('smMsg262') || {}).textContent.replace(/\s+/g, ' ').trim());
  const stored = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-smart.v1') || '[]'); } catch (e) { return 'unreadable'; } });

  // Save one rule.
  await p.evaluate(() => {
    document.getElementById('smName262').value = 'Jazz night';
    document.getElementById('smSource262').value = 'all';
    document.getElementById('smQuery262').value = 'jazz';
    document.getElementById('smSave262').click();
  });
  await p.waitForTimeout(600);
  assert.equal(await msg(), 'Rule saved.', 'saving still answers in the card');
  assert.equal((await stored()).length, 1, 'and the rule is stored');

  // Remove it: the answer is in the card, and the rule is gone.
  const removed = await p.evaluate(() => {
    const box = document.getElementById('smSaved262');
    const btns = box ? box.querySelectorAll('button') : [];
    if (!btns.length) return false;
    btns[btns.length - 1].click();
    return true;
  });
  assert.equal(removed, true, 'the card lists a rule to remove');
  await p.waitForTimeout(700);
  assert.equal(await msg(), 'Rule removed.', 'removing a rule answers in the card');
  assert.equal((await stored()).length, 0, 'and the rule is gone');

  // A save that cannot write: the sentence is in the card and nothing is added.
  const stubbed = await p.evaluate(() => {
    const orig = localStorage.setItem.bind(localStorage);
    try { localStorage.setItem = function () { throw new Error('quota'); }; } catch (e) { return false; }
    document.getElementById('smName262').value = 'Second rule';
    document.getElementById('smSave262').click();
    setTimeout(() => { try { localStorage.setItem = orig; } catch (e) {} }, 0);
    return true;
  });
  assert.equal(stubbed, true, 'storage could be made to fail for this check');
  await p.waitForTimeout(700);
  assert.equal(await msg(), 'Could not save. Your data is unchanged.', 'a failed save says so in the card');
  assert.equal((await stored()).length, 0, 'and no rule was added');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
