// Round 9179: a section row keeps its English words on a Hindi or Gujarati phone.
//
// The palette's section rows carried only their translated label as search words, so on a Hindi phone a
// reader who typed "download" - the name every other surface shows in English - found nothing named
// Downloader, and round 9178's note could not fire for it either. The links keep their English words the
// same way the shortcut sheet's rows do (round 5975), and the section row is found by both languages.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1';
    let prefs = {};
    try { prefs = JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { prefs = {}; }
    prefs.lang = 'hi';
    localStorage.setItem(k, JSON.stringify(prefs));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(700);

  const search = async (query) => {
    await p.keyboard.down('Control');
    await p.keyboard.press('KeyK');
    await p.keyboard.up('Control');
    await p.waitForSelector('#vpPalIn', { timeout: 4000 });
    await p.fill('#vpPalIn', query);
    await p.waitForTimeout(350);
    const out = await p.evaluate(() => {
      const list = document.getElementById('vpPalList');
      const groups = Array.from(list.querySelectorAll('.vp-pal-grp')).map((g) => (g.textContent || '').trim());
      const rows = Array.from(list.querySelectorAll('.vp-pal-item')).map((d) => (d.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40));
      const note = list.querySelector('.vp-pal-note8405');
      return { groups, rows, note: note ? (note.textContent || '').trim() : null };
    });
    await p.keyboard.press('Escape');
    await p.waitForTimeout(150);
    return out;
  };

  // The page is in Hindi, so the row reads in Hindi; the words that find it are both languages.
  const hindi = await search('डाउनलोडर');
  assert.ok(hindi.rows.some((r) => /डाउनलोडर/.test(r)), 'the Hindi name finds the section: ' + JSON.stringify(hindi.rows.slice(0, 3)));

  // The section row itself, not a feature whose Hindi name happens to contain the word: the row reads
  // exactly the section's name, with only the pin glyph beside it.
  const english = await search('download');
  assert.ok(english.rows.some((r) => r.replace('\u2606', '').trim() === 'डाउनलोडर'), 'and so does the English name on a Hindi page: ' + JSON.stringify(english.rows.slice(0, 3)));

  // With Simple mode on, the same English query now reaches the note that names the hidden command.
  await p.evaluate(() => document.getElementById('simpleModeChk').click());
  await p.waitForTimeout(900);
  const hidden = await search('download');
  assert.ok(hidden.note && /डाउनलोडर/.test(hidden.note), 'the note names the hidden section on a Hindi page: ' + JSON.stringify(hidden.note));

  assert.deepEqual(errors, []);
  console.log('PASS a section row is found by its English name on a Hindi page, and named when Simple mode hides it');
}).catch((e) => { console.error(e); process.exitCode = 1; });
