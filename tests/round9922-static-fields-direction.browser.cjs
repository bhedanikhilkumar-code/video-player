// Round 9922 (worker 17): every search box the static page ships, plus the playlist name field.
//
// Round 9920 took five fields built in app-1. This round is the other construction site: the markup in index.html
// itself. Eight fields there hold text a person writes in whatever script - the seven search boxes (library, queue
// filter, moments, notes, lyrics, shortcuts, help) and the playlist name - and none carried a dir,
// so a Hebrew or Arabic query laid out left to right.
//
// The assertion is the four-way one, so a blanket rtl cannot pass: Hebrew rtl, Arabic rtl, a Latin value still ltr, and
// an empty field ltr so a placeholder reads normally.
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
    const ids = ['markFindIn', 'noteFindIn', 'lyrFindQ', 'scFind', 'faqSearch', 'libSearch', 'qFilter297', 'plName'];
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
    assert.equal(r.heb, 'rtl', id + ' lays a Hebrew query out right to left');
    assert.equal(r.ar, 'rtl', id + ' lays an Arabic query out right to left');
    assert.equal(r.lat, 'ltr', id + ' still lays a Latin query out left to right');
    assert.equal(r.empty, 'ltr', id + ' is left to right when it is empty');
  }

  assert.deepEqual(errors, []);
  console.log('PASS eight fields in the static markup follow the script of what is typed into them');
}).catch((e) => { console.error(e); process.exitCode = 1; });
