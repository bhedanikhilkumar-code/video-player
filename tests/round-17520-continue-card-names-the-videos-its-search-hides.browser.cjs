/* Round 17520: the Continue watching card says when its search hides videos from Save as text file and Copy list.
   Measured on the base 2027-01-01: with four half-watched videos on the card and "alpha" in the library search, the
   card drew one row and both chips acted on that one row - the file held one video and the copied list held one - while
   the line said only "Started the text file download." The all-hidden case already speaks ("The filters hide every
   video - nothing to save."); the partial case said nothing. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [], hist: [
        { id: 'aaa00000001', title: 'alpha one', t: 30, dur: 100 },
        { id: 'bbb00000002', title: 'beta two', t: 30, dur: 100 },
        { id: 'ccc00000003', title: 'gamma three', t: 30, dur: 100 },
        { id: 'ddd00000004', title: 'delta four', t: 30, dur: 100 }
      ]
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForFunction(() => document.querySelectorAll('#continueList li[data-libvid]').length === 4, null, { timeout: 20000 });

  // The search narrows the card itself, so the chips follow the rows it draws (rounds 222, 5630).
  await p.evaluate(() => {
    const s = document.getElementById('libSearch');
    s.value = 'alpha';
    s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForFunction(() => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('#continueList li[data-libvid]'));
    let hidden = 0;
    rows.forEach((li) => { if (li.style.display === 'none') hidden++; });
    return rows.length === 4 && hidden === 3;
  }, null, { timeout: 20000 });

  const press = (id) => p.evaluate((bid) => new Promise((resolve) => {
    const seen = [];
    const mo = new MutationObserver(() => {
      const t = document.getElementById('vpToast');
      const now = t && t.textContent ? t.textContent.trim() : '';
      if (now && seen[seen.length - 1] !== now) seen.push(now);
    });
    mo.observe(document.body, { subtree: true, childList: true, characterData: true });
    const b = document.getElementById(bid);
    if (!b) { mo.disconnect(); return resolve({ msg: 'button not found' }); }
    b.click();
    setTimeout(() => {
      mo.disconnect();
      const t = document.getElementById('vpToast');
      resolve({ msg: seen.join(' | ') || (t ? (t.textContent || '').trim() : '') });
    }, 1200);
  }), id);

  const txt = await press('contTxtBtn');
  assert.match(txt.msg, /Started the text file download/, 'the text-file line says the download started: ' + txt.msg.slice(0, 200));
  assert.match(txt.msg, /3 videos are hidden by the filters/, 'and names the three videos the search hid from the file: ' + txt.msg.slice(0, 200));

  const cop = await press('contCopyBtn');
  assert.match(cop.msg, /Continue watching list copied/, 'the copy line says the list was copied: ' + cop.msg.slice(0, 200));
  assert.match(cop.msg, /3 videos are hidden by the filters/, 'and names the three videos the search hid from the copied list: ' + cop.msg.slice(0, 200));

  // With the search cleared every row is back, so the line says nothing about hidden videos.
  await p.evaluate(() => {
    const s = document.getElementById('libSearch');
    s.value = '';
    s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForFunction(() => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('#continueList li[data-libvid]'));
    return rows.length === 4 && rows.every((li) => li.style.display !== 'none');
  }, null, { timeout: 20000 });
  const clean = await press('contTxtBtn');
  assert.ok(!/hidden by the filters/.test(clean.msg), 'with no search the line says nothing about hidden videos: ' + clean.msg.slice(0, 200));
  assert.match(clean.msg, /Started the text file download/, 'and still says the download started: ' + clean.msg.slice(0, 200));

  // The sentences are the app's own, so they arrive in the reader's language: a row missing its Hindi or
  // Gujarati half would show English there.
  const setLang = async (lang) => {
    await p.evaluate((l) => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = l; pr.langPick360 = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    }, lang);
    await boot();
    await p.waitForFunction((l) => document.documentElement.lang === l, lang, { timeout: 30000 });
    await p.waitForFunction(() => document.querySelectorAll('#continueList li[data-libvid]').length === 4, null, { timeout: 20000 });
    await p.evaluate(() => {
      const s = document.getElementById('libSearch');
      s.value = 'alpha';
      s.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.waitForFunction(() => {
      const rows = Array.prototype.slice.call(document.querySelectorAll('#continueList li[data-libvid]'));
      let hidden = 0;
      rows.forEach((li) => { if (li.style.display === 'none') hidden++; });
      return rows.length === 4 && hidden === 3;
    }, null, { timeout: 20000 });
  };
  for (const [lang, script, sample] of [['hi', /[\u0900-\u097F]/, '\u091b\u093f\u092a\u0947'], ['gu', /[\u0A80-\u0AFF]/, '\u0a9b\u0ac1\u0aaa\u0abe\u0aaf\u0ac7\u0ab2\u0abe']]) {
    await setLang(lang);
    const got = await press('contTxtBtn');
    assert.match(got.msg, script, 'the ' + lang + ' line is in its own script: ' + got.msg.slice(0, 200));
    assert.match(got.msg, new RegExp(sample), 'and names the hidden videos in ' + lang + ': ' + got.msg.slice(0, 200));
    assert.ok(!/hidden by the filters/.test(got.msg), 'no English half is left in the ' + lang + ' line: ' + got.msg.slice(0, 200));
  }

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS the continue card names the videos its search hides from Save as text file and Copy list, and says nothing when nothing is hidden');
});

