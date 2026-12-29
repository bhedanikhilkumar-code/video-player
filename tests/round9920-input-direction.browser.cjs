// Round 9920 (worker 17): text fields a person writes into, carrying no dir at all.
//
// Round 9212's rule covers an element that holds a name. An <input> or <textarea> is that element while a person is
// typing in it: the value is theirs, in whatever script they write, and with no dir the field is an LTR paragraph
// forever. The sweep for this round read all 95 text fields on a Hindi page and every one computed ltr with a Hebrew or
// Arabic value. This round takes the five in app-1's media and lookup cards; the rest of the class is the next rounds'
// work.
//
// dir="auto" is the right attribute and not a blanket rtl: the test proves the field follows the text, laying out rtl
// for a Hebrew value and ltr for a Latin one, and staying ltr when empty so a placeholder or a time reads normally.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const HE = 'שיר ארוך בעברית';
  const AR = 'أغنية عربية طويلة';
  const LA = 'plain english title';
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.waitForTimeout(600);

  const st = await p.evaluate(({ HE, AR, LA }) => {
    const ids = ['mediaShelfName346', 'mediaCollectionName349', 'mediaEditorName349', 'mediaImportText347', 'whIn'];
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
    assert.equal(r.heb, 'rtl', id + ' lays a Hebrew value out right to left');
    assert.equal(r.ar, 'rtl', id + ' lays an Arabic value out right to left');
    assert.equal(r.lat, 'ltr', id + ' still lays a Latin value out left to right');
    assert.equal(r.empty, 'ltr', id + ' is left to right when it is empty');
  }

  assert.deepEqual(errors, []);
  console.log('PASS five text fields follow the script of what is typed into them');
}).catch((e) => { console.error(e); process.exitCode = 1; });
