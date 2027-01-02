// GUARD-BUDGET: 150 s - it boots once, loads a device file, saves three notes (Arabic, Hebrew, Latin) and reads the row
// that lists each of them.
// Run: node tests/round17627-a-note-row-runs-in-its-own-direction.browser.cjs
// Round 17627 (w16): the chip that lists a video's notes put the video's name and the note's own words into one
// textContent string with no direction, so a note typed in Arabic or Hebrew was drawn in the left-to-right box the chip
// inherits. dir="auto" on the chip alone is not enough either: it takes its direction from the first strong character, and
// here that is the Latin file name - measured on the tip, the chip stayed ltr with dir="auto" set. The name and the note are
// two runs in two languages, so each has its own element and its own dir="auto".
//
// Three cases, because a fix that flipped everything to rtl would pass only the first: an Arabic note reads rtl, a Hebrew
// note reads rtl, and a Latin note still reads ltr. And the name half is read too, so a fix that dropped it cannot pass.
const assert = require('node:assert/strict');
const path = require('node:path');

process.chdir(__dirname + '/..');

process.env.VP_TEST_POINTER = 'fine';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
  });
  await boot();
  await p.waitForTimeout(3500);

  const input = await p.$('#lpFile');
  assert.ok(input, 'the player still takes a device file');
  await input.setInputFiles(path.resolve('tests/fixtures/w27-cap-clip.mp4'));
  await p.waitForTimeout(2500);
  await p.evaluate(() => { [...document.querySelectorAll('section.sec-collapsed .sec-toggle')].forEach((t) => { try { t.click(); } catch (e) {} }); });
  await p.waitForTimeout(1200);

  const saveNote = async (note) => {
    const ok = await p.evaluate((n) => {
      const b = document.getElementById('noteBox');
      if (!b) return false;
      b.focus();
      b.value = n;
      b.dispatchEvent(new Event('input', { bubbles: true }));
      b.dispatchEvent(new Event('change', { bubbles: true }));
      b.blur();
      return true;
    }, note);
    assert.ok(ok, 'the notes card still has its box');
    await p.waitForTimeout(2200);
  };

  // the chip that lists this note, and the element that holds the note's own words inside it
  const readRow = (note) => p.evaluate((n) => {
    for (const b of document.querySelectorAll('button.chip')) {
      const t = (b.textContent || '').trim();
      if (t.indexOf('\uD83D\uDCDD') !== 0) continue;
      if (t.indexOf(n.slice(0, 8)) < 0) continue;
      const r = b.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const spans = [...b.querySelectorAll('span')];
      const noteEl = spans.find((s) => (s.textContent || '').trim() === n) || null;
      return {
        text: t.slice(0, 44),
        chipDir: b.getAttribute('dir'),
        chipDirection: getComputedStyle(b).direction,
        noteElement: noteEl ? { dir: noteEl.getAttribute('dir'), direction: getComputedStyle(noteEl).direction } : null,
        nameText: spans.length ? (spans[0].textContent || '').trim() : null,
      };
    }
    return null;
  }, note);

  const cases = [
    { name: 'Arabic', note: 'ملاحظة عربية للاختبار', want: 'rtl' },
    { name: 'Hebrew', note: 'הערה בעברית לבדיקה', want: 'rtl' },
    { name: 'Latin', note: 'a plain english note', want: 'ltr' },
  ];
  for (const c of cases) {
    await saveNote(c.note);
    const row = await readRow(c.note);
    assert.ok(row, 'the ' + c.name + ' note has a row on screen: ' + JSON.stringify(row));
    console.log('ok: ' + c.name + ' row reads ' + JSON.stringify(row));
    assert.ok(row.noteElement, 'the ' + c.name + " note's own words are in their own element: " + JSON.stringify(row));
    assert.equal(row.noteElement.direction, c.want, 'the ' + c.name + ' note runs in its own direction: ' + JSON.stringify(row));
    assert.ok(row.nameText && row.nameText.indexOf('w27-cap-clip.mp4') >= 0, 'and the name half still names the file: ' + JSON.stringify(row));
  }

  console.log('PASS round17627: a note row runs in its own direction, and its name half stays put');
});
