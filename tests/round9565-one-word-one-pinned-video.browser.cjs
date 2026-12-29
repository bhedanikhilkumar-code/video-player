// Round 9565 (w2): two counts that said one as many.
//
// The scratch pad counted a single word as "1 words", and every history tidy-up that left a single pinned row alone
// said "1 pinned videos were kept". Both pick the form that fits now, with Hindi and Gujarati rows beside the plural.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  async function seed(lang, lib) {
    await p.evaluate(({ lang, lib }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }, { lang, lib });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  }

  // The scratch pad: one word is one word, three are three.
  await seed('en', { favs: [], later: [], queue: [], hist: [] });
  const type = async (text) => {
    await p.evaluate((t) => {
      const box = document.getElementById('scratchBox');
      box.value = t;
      box.dispatchEvent(new Event('input', { bubbles: true }));
    }, text);
    await p.waitForTimeout(150);
    return p.evaluate(() => document.getElementById('scratchCount').textContent.replace(/\s+/g, ' ').trim());
  };
  assert.equal(await type('hello'), '1 word');
  assert.equal(await type('hello there friend'), '3 words');
  assert.equal(await type(''), '');

  // History tidy-up: one old row gone, one pinned old row kept.
  const tidy = async (lang, pinnedOld) => {
    const old = Date.now() - 60 * 86400000;
    const hist = [{ id: 'aaaaaaaaaaa', title: 'Old row', ts: old }];
    if (pinnedOld) hist.push({ id: 'bbbbbbbbbbb', title: 'Pinned old row', ts: old, keep320: true });
    await seed(lang, { favs: [], later: [], queue: [], hist });
    await p.evaluate(() => {
      const sel = document.getElementById('histKeepSel');
      sel.value = '30';
      document.getElementById('histKeepBtn').click();
    });
    await p.waitForTimeout(1500);
    return p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  };

  const one = await tidy('en', true);
  assert.ok(/1 pinned video was kept/.test(one), 'one kept pinned row reads as one, got "' + one + '"');

  const none = await tidy('en', false);
  assert.ok(!/pinned/.test(none), 'no pinned row kept says nothing about pinned rows, got "' + none + '"');

  const hi = await tidy('hi', true);
  assert.ok(/1 पिन किया वीडियो रखा गया/.test(hi), 'the Hindi page says one pinned video, got "' + hi + '"');

  assert.deepEqual(errors, []);
  console.log('PASS the scratch pad counts one word and the tidy-up counts one pinned video');
}).catch((e) => { console.error(e); process.exitCode = 1; });
