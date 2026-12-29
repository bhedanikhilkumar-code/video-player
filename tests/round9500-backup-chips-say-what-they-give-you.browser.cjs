// Round 9500 (w2): two backup chips sat one word apart with an invisible difference, and a third named no list.
//
// Reading the "Your videos" card cold: "Export backup" against "Copy backup" is the same backup to a file or to the
// clipboard, and neither label said which; "Export backup" against "Export settings only" differs by one word while
// the difference (the lists are left out) is invisible; and "Export this list" reads like a third kind of backup
// when it actually exports whichever list the small picker beside it is showing.
//
// The three now say what they give you: "Copy backup to clipboard", "Export settings, without lists", and a button
// that names the list it would export - "Export Favourites", "Export Watch later", "Export The queue" - following
// the picker as it changes.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(400);

    // The disagreement this round is about: the export-one-list button named no list.
    const follow = await p.evaluate(() => {
      const sel = document.getElementById('libExpOneSel324'), btn = document.getElementById('libExpOne324');
      if (!sel || !btn) return { miss: true };
      const seen = [];
      for (const opt of [...sel.options]) {
        sel.value = opt.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        // The label is repainted by the same function the language pass uses.
        window.__relang.forEach((f) => { try { f(); } catch (e) {} });
        seen.push({ option: opt.textContent.trim(), label: btn.textContent.replace(/\s+/g, ' ').trim() });
      }
      return { seen, still: btn.textContent.replace(/\s+/g, ' ').trim() };
    });
    assert.ok(!follow.miss, lang + ': the one-list export control is on the page');
    for (const row of follow.seen) {
      assert.ok(row.label.indexOf(row.option) >= 0, lang + ': the button names the list the picker shows ("' + row.option + '" -> "' + row.label + '")');
    }

    const labels = await p.evaluate(() => ({
      copy: (document.getElementById('libCopyBackup') || {}).textContent.replace(/\s+/g, ' ').trim(),
      set: (document.getElementById('libExpSet289') || {}).textContent.replace(/\s+/g, ' ').trim(),
    }));
    const words = {
      en: { copy: /clipboard/i, set: /without lists/i },
      hi: { copy: /क्लिपबोर्ड/, set: /बिना लिस्ट/ },
      gu: { copy: /ક્લિપબોર્ડ/, set: /યાદી વગર/ },
    }[lang];
    assert.ok(words.copy.test(labels.copy), lang + ': the copy chip says where the backup goes (' + labels.copy + ')');
    assert.ok(words.set.test(labels.set), lang + ': the settings chip says what it leaves out (' + labels.set + ')');
    assert.notEqual(labels.copy, labels.set, lang + ': the two chips do not read as the same thing');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the backup chips say what each one gives you, and the one-list export names its list');
}).catch((e) => { console.error(e); process.exitCode = 1; });
