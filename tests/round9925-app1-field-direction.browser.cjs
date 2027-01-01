// Round 9925 (worker 17): the fields app-1 writes into its own markup, where a person writes a note, a tag, a moment
// name or a task.
//
// Six of them: the timestamp note box, the typed-ranges box, the list-import box, the tag field, the moment-name field
// and the task field. All six hold text a person writes in whatever script and none carried a dir, so a Hebrew or Arabic
// entry laid out left to right. The read-only recap boxes are in the same file and the same class and are deliberately
// not here: they hold generated text that begins with an app label, which is the mixed case.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const HE = 'שיר ארוך בעברית';
  const AR = 'أغنية عربية طويلة';
  const LA = 'plain english note';
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.waitForTimeout(600);

  const st = await p.evaluate(({ HE, AR, LA }) => {
    const ids = ['tnoteTa306', 'clipTypedTa586', 'lsInput261', 'tgIn', 'mfIn', 'taskInput'];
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
    assert.ok(!r.missing, id + ': the field is on the page');
    assert.equal(r.dir, 'auto', id + ' carries dir="auto" (got ' + r.dir + ')');
    assert.equal(r.heb, 'rtl', id + ' lays a Hebrew entry out right to left');
    assert.equal(r.ar, 'rtl', id + ' lays an Arabic entry out right to left');
    assert.equal(r.lat, 'ltr', id + ' still lays a Latin entry out left to right');
    assert.equal(r.empty, 'ltr', id + ' is left to right when it is empty');
  }

  assert.deepEqual(errors, []);
  console.log('PASS six fields app-1 writes into its own markup follow the script of what is typed');
}).catch((e) => { console.error(e); process.exitCode = 1; });
