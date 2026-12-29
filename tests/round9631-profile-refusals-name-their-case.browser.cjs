// Round 9631 (w2): one sentence answered three faults in the playback-profile card.
//
// "Choose a new name. Up to 6 profiles can be saved." was printed for an empty name, for a name that is already saved,
// and for the six-profile cap. A person who had typed nothing was told about a limit, and a person whose name was taken
// was told to choose a new one without being told why the one they chose was refused. Each case names itself now, the
// shape rounds 9629, 9534 and 9540 gave the other cards.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.waitForTimeout(400);
  // The toast hides itself, so the first non-empty text after a click is the message - read it as soon as it appears.
  const save = async (name) => {
    // Wait for the previous toast to go, so the message read below is this attempt's.
    await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !t || !t.classList.contains('show'); }, null, { timeout: 8000 }).catch((e) => { throw new Error('round9631-profile-refusals-name-their-case: the toast from the previous step never cleared within its timeout - this guard reads the next toast, so a timeout here is the finding, not a slow box: ' + e.message); });
    await p.fill('#prName262', name);
    await p.evaluate(() => document.getElementById('prSave262').click());
    let seen = '';
    for (let i = 0; i < 12 && !seen; i++) {
      await p.waitForTimeout(60);
      seen = await p.evaluate(() => {
        const t = document.getElementById('vpToast');
        return t && t.classList.contains('show') ? (t.textContent || '').trim() : '';
      });
    }
    return seen;
  };
  const count = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-profiles.v1') || '[]').length);

  const noName = await p.evaluate(() => window.T('Type a name for this profile.'));
  const dup = await p.evaluate(() => window.T('A profile with that name already exists.'));
  const full = await p.evaluate(() => window.T('Six profiles are saved already. Delete one before saving another.'));

  assert.equal(await save(''), noName, 'an empty name asks for a name');
  assert.equal(await count(), 0, 'and saves nothing');
  const firstSave = await save('One');
  assert.ok([noName, dup, full].indexOf(firstSave) < 0, 'a new name is not refused ("' + firstSave + '")');
  assert.equal(await count(), 1, 'and the profile is there');
  assert.equal(await save('One'), dup, 'a name already saved says so');
  assert.equal(await count(), 1, 'and does not save a second copy');
  for (const n of ['Two', 'Three', 'Four', 'Five', 'Six']) await save(n);
  assert.equal(await count(), 6, 'six profiles are saved');
  assert.equal(await save('Seven'), full, 'the seventh names the cap');
  assert.equal(await count(), 6, 'and is not saved');
  assert.deepEqual(errors, []);
  console.log('PASS the profile card names which of its three faults it found');
}).catch((e) => { console.error(e); process.exitCode = 1; });
