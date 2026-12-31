// Round 9926 (worker 17): the search boxes app-1 writes into its own markup.
//
// Six of them: the saved-searches search, the transcript search, the pause-at search, the folder search, the caption
// search and the collection search. Each holds a query a person types in whatever script and none carried a dir, so a
// Hebrew or Arabic query laid out left to right. They are grouped by what they are rather than by which card builds
// them, because they all live in one bundle and one re-apply covers them all - the cost the grouping was meant to bound.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const HE = 'שיר ארוך בעברית';
  const AR = 'أغنية عربية طويلة';
  const LA = 'plain english query';
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.waitForTimeout(600);

  const st = await p.evaluate(({ HE, AR, LA }) => {
    const ids = ['rcSearch261', 'trSearch261', 'paSearch262', 'folderSearch276', 'clSearch422', 'ccSearch501'];
    const out = {};
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) { out[id] = { missing: true }; continue; }
      const rec = { dir: el.getAttribute('dir') };
      el.value = HE; rec.heb = getComputedStyle(el).direction;
      el.value = AR; rec.ar = getComputedStyle(el).direction;
      el.value = LA; rec.lat = getComputedStyle(el).direction;
      el.value = ''; rec.empty = getComputedStyle(el).direction;
      out[id] = rec;
    }
    return out;
  }, { HE, AR, LA });

  for (const id of Object.keys(st)) {
    const r = st[id];
    assert.ok(!r.missing, id + ': the search box is on the page');
    assert.equal(r.dir, 'auto', id + ' carries dir="auto" (got ' + r.dir + ')');
    assert.equal(r.heb, 'rtl', id + ' lays a Hebrew query out right to left');
    assert.equal(r.ar, 'rtl', id + ' lays an Arabic query out right to left');
    assert.equal(r.lat, 'ltr', id + ' still lays a Latin query out left to right');
    assert.equal(r.empty, 'ltr', id + ' is left to right when it is empty');
  }

  assert.deepEqual(errors, []);
  console.log('PASS six search boxes app-1 writes into its own markup follow the script of the query');
}).catch((e) => { console.error(e); process.exitCode = 1; });
