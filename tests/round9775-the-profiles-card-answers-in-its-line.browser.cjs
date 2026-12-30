// Round 9775 (w2): the playback-profiles card answered three things in toasts while owning no status line at all - the
// refusal (no name, a duplicate name, the six-profile cap), a failed save, and a removal, which leaves nothing to undo.
//
// The card has a line now, and the sentences are keys re-read at paint, so a language switch keeps them. The removal is
// measured with the profile list beside it: a card that said "Profile removed." while keeping the profile would pass a
// test that only read the sentence.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 320, height: 900 });
  const openAll = () => p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await openAll();
  const line = () => p.evaluate(() => {
    const e = document.getElementById('prMsg262');
    return e ? { text: (e.textContent || '').replace(/\s+/g, ' ').trim(), hidden: !!e.hidden } : null;
  });
  const profiles = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-profiles.v1') || '[]') || []).length; } catch (e) { return -1; } });

  assert.notEqual(await line(), null, 'the card has a status line');

  // A save with no name: the refusal is in the card.
  await p.evaluate(() => { document.getElementById('prName262').value = ''; document.getElementById('prSave262').click(); });
  await p.waitForTimeout(400);
  assert.deepEqual(await line(), { text: 'Type a name for this profile.', hidden: false }, 'a save with no name says why in the card');
  assert.equal(await profiles(), 0, 'and nothing was saved');

  // A save with a name: the card says so, and the profile is there.
  await p.evaluate(() => { document.getElementById('prName262').value = 'Night'; document.getElementById('prSave262').click(); });
  await p.waitForTimeout(500);
  assert.deepEqual(await line(), { text: 'Profile saved.', hidden: false }, 'a saved profile answers in the card');
  assert.equal(await profiles(), 1, 'and it is stored');

  // The same name again: the refusal names the problem.
  await p.evaluate(() => { document.getElementById('prName262').value = 'Night'; document.getElementById('prSave262').click(); });
  await p.waitForTimeout(400);
  assert.equal((await line()).text, 'A profile with that name already exists.', 'a duplicate name says which fault it is');
  assert.equal(await profiles(), 1, 'and nothing was added');

  // Removing it: the card says so, and the list is empty.
  const removed = await p.evaluate(() => {
    const box = document.getElementById('prList262');
    const btns = box ? [...box.querySelectorAll('button')].filter((b) => (b.textContent || '').trim() === 'Remove') : [];
    if (!btns.length) return false;
    btns[0].click();
    return true;
  });
  assert.equal(removed, true, 'the card lists a profile to remove');
  await p.waitForTimeout(500);
  assert.deepEqual(await line(), { text: 'Profile removed.', hidden: false }, 'a removal answers in the card');
  assert.equal(await profiles(), 0, 'and the profile is gone');

  // A save that cannot write: the sentence is in the card, and nothing is added.
  const stubbed = await p.evaluate(() => {
    const orig = localStorage.setItem.bind(localStorage);
    try { localStorage.setItem = function () { throw new Error('quota'); }; } catch (e) { return false; }
    document.getElementById('prName262').value = 'Second';
    document.getElementById('prSave262').click();
    setTimeout(() => { try { localStorage.setItem = orig; } catch (e) {} }, 0);
    return true;
  });
  assert.equal(stubbed, true, 'storage could be made to fail for this check');
  await p.waitForTimeout(500);
  assert.equal((await line()).text, 'Could not save. Your data is unchanged.', 'a failed save says so in the card');
  assert.equal(await profiles(), 0, 'and nothing was added');

  assert.deepEqual(errors, []);
  console.log('PASS the profiles card answers in its own line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
