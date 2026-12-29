// Round 14200 (queue lane): the speed, volume and Escape keys measured on 2026-12-25, pinned so the next lane does not have
// to take them again and cannot quietly break them. Nothing in the page changes: every case below was measured true first.
//   - the file player's speed chips are 0.5x, 0.75x, 1x, 1.25x, 1.5x, 2x, 2.5x, 3x, and < / > walk exactly that row and
//     stop at both ends;
//   - + / = , - / _ and ArrowUp / ArrowDown move the volume by 5 and stop at 0 and at 100;
//   - Escape closes the command palette (Ctrl+K), leaves cinema mode, unlocks the touch lock and clears the library search;
//   - ? opens the full-size shortcut sheet and closes it again, and Escape closes the palette while the shortcuts section
//     stays open.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();  // round 14641: the /tmp fixture this guard names, written if missing
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const bootClean = async () => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
  };
  const state = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const chip = document.querySelector('#lpSpeeds .chip.active');
    return {
      rate: v ? Math.round(v.playbackRate * 100) / 100 : null,
      vol: v ? Math.round(v.volume * 100) : null,
      chip: chip ? (chip.textContent || '').trim() : '',
      palette: !!document.getElementById('vpPal'),
      paletteFocus: (document.activeElement || {}).id || '',
      sheet: !!document.getElementById('scHelpOverlay'),
      sectionOpen: (document.getElementById('scBox') || {}).open,
      cinemaOn: document.documentElement.classList.contains('cinema-on'),
      lockPressed: (document.getElementById('lockBtn') || {}).getAttribute ? document.getElementById('lockBtn').getAttribute('aria-pressed') : '',
      lockVeil: !!document.querySelector('.vp-lock-veil'),
      libSearch: (document.getElementById('libSearch') || {}).value
    };
  });
  const tap = async (keys, wait) => {
    for (const k of keys) { await p.keyboard.press(k); await p.waitForTimeout(wait || 420); }
  };

  await bootClean();

  // 1. the speed chips, then the keys that walk them
  const chips = await p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#lpSpeeds .chip'), (c) => (c.textContent || '').trim()));
  assert.deepEqual(chips, ['0.5x', '0.75x', '1x', '1.25x', '1.5x', '2x', '2.5x', '3x'],
    'the file player offers 0.5x to 3x in eight chips');

  await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
  await p.evaluate(() => { const el = document.getElementById('lpFile'); if (el) el.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(500);

  let s = await state();
  assert.equal(s.rate, 1, 'a file opens at 1x');

  const up = [];
  for (let i = 0; i < 5; i++) { await tap(['>']); const t = await state(); up.push(t.rate); assert.equal(t.chip, t.rate + 'x', 'the lit chip names the rate the key reached'); }
  assert.deepEqual(up, [1.25, 1.5, 2, 2.5, 3], '> walks 1x up through 1.25, 1.5, 2, 2.5 to 3x');
  await tap(['>', '>']);
  assert.equal((await state()).rate, 3, '> past the top stays at 3x');

  const down = [];
  for (let i = 0; i < 7; i++) { await tap(['<']); down.push((await state()).rate); }
  assert.deepEqual(down, [2.5, 2, 1.5, 1.25, 1, 0.75, 0.5], '< walks back down to 0.5x');
  await tap(['<', '<']);
  assert.equal((await state()).rate, 0.5, '< past the bottom stays at 0.5x, and the file player never reaches 0.25x');

  await tap(['\\']);
  s = await state();
  assert.equal(s.rate, 1, '\\ puts the speed back to 1x');
  assert.equal(s.chip, '1x', 'and the 1x chip is the lit one');

  // 2. the volume keys
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.volume = 0.5; });
  await p.waitForTimeout(200);
  await tap(['+', '+']);
  assert.equal((await state()).vol, 60, '+ moves the volume up by 5 each press');
  await tap(['=']);
  assert.equal((await state()).vol, 65, '= is the same key as +');
  await tap(['-']);
  assert.equal((await state()).vol, 60, '- moves the volume down by 5');
  await tap(['_']);
  assert.equal((await state()).vol, 55, '_ is the same key as -');
  await tap(['ArrowUp', 'ArrowUp']);
  assert.equal((await state()).vol, 65, 'ArrowUp moves the volume up by 5');
  await tap(['ArrowDown']);
  assert.equal((await state()).vol, 60, 'ArrowDown moves the volume down by 5');
  await tap(Array(14).fill('-'));
  assert.equal((await state()).vol, 0, 'the volume stops at 0');
  await tap(Array(22).fill('+'));
  assert.equal((await state()).vol, 100, 'the volume stops at 100');

  // 3. Escape: the palette, cinema, the touch lock, the library search
  await p.evaluate(() => document.body.focus());
  await p.keyboard.press('Control+k');
  await p.waitForTimeout(600);
  s = await state();
  assert.equal(s.palette, true, 'Ctrl+K opens the command palette');
  assert.equal(s.paletteFocus, 'vpPalIn', 'and focus lands in its box');
  await tap(['Escape'], 600);
  s = await state();
  assert.equal(s.palette, false, 'Escape closes the command palette');

  await p.evaluate(() => document.getElementById('cinemaBtn').click());
  await p.waitForTimeout(600);
  assert.equal((await state()).cinemaOn, true, 'the cinema button turns cinema mode on');
  await tap(['Escape'], 600);
  assert.equal((await state()).cinemaOn, false, 'Escape leaves cinema mode');

  await p.evaluate(() => document.getElementById('lockBtn').click());
  await p.waitForTimeout(700);
  s = await state();
  assert.equal(s.lockPressed, 'true', 'the lock pill turns the touch lock on');
  assert.equal(s.lockVeil, true, 'and the veil is over the player');
  await tap(['Escape'], 700);
  s = await state();
  assert.equal(s.lockPressed, 'false', 'Escape unlocks the touch lock');
  assert.equal(s.lockVeil, false, 'and the veil is gone');

  await p.evaluate(() => { const b = document.getElementById('libSearch'); b.focus(); b.value = 'zzz'; b.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(300);
  assert.equal((await state()).libSearch, 'zzz', 'the library search holds what was typed');
  await tap(['Escape'], 500);
  assert.equal((await state()).libSearch, '', 'Escape clears the library search while the box has focus');

  // 4. ? and the shortcuts section
  await bootClean();
  await p.evaluate(() => document.body.focus());
  await p.keyboard.press('?');
  await p.waitForTimeout(600);
  assert.equal((await state()).sheet, true, '? opens the full-size shortcut sheet with no video open');
  await p.keyboard.press('?');
  await p.waitForTimeout(600);
  assert.equal((await state()).sheet, false, 'a second ? closes it');

  await p.evaluate(() => { const b = document.getElementById('scBox'); b.scrollIntoView({ block: 'center' }); document.getElementById('scSum').click(); });
  await p.waitForTimeout(400);
  assert.equal((await state()).sectionOpen, true, 'the shortcuts section opens');
  await p.keyboard.press('Control+k');
  await p.waitForTimeout(600);
  assert.equal((await state()).palette, true, 'Ctrl+K opens the palette on top of the open section');
  await tap(['Escape'], 600);
  s = await state();
  assert.equal(s.palette, false, 'Escape closes the palette first');
  assert.equal(s.sectionOpen, true, 'and leaves the shortcuts section open, the way it was');
  await tap(['Escape'], 400);
  assert.equal((await state()).sectionOpen, true, 'a second Escape does not close the section, and nothing claims it does');

  console.log('round14200: the speed ladder, the volume step and the four Escape clauses all still hold');
});
