// Round 9927 (worker 17): the class-level guard for text fields, and the five static note boxes it covers first.
//
// The rounds so far fixed fields one group at a time and the note listed what was left. A list a person remembers is not
// a guard: a field added next month would join the unfixed set silently and no test would notice. This test holds the
// inventory instead, in the shape the finder's STILL_UNFOUND carries its reasons:
//
//   EXEMPT  - fields that hold a time, a timestamp, a URL, a password or generated text. They stay left to right by
//             round 9212's rule, and the test requires them to carry no dir, so nobody can "fix" one into rtl later.
//   PENDING - fields that hold a name, a note or a query and have no dir yet. Each is an obligation: the test requires
//             them to carry no dir, so the day one is fixed the test fails until its entry is deleted.
//   Everything else on the page is a text field that must carry dir="auto". A new field is in none of the lists, so it
//             fails this test until it is either given a dir or written into EXEMPT with a reason.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // Why each field stays left to right. One line each, because the reason is the part that cannot be inferred later.
  const EXEMPT = {
    linkInput: 'a YouTube URL, not prose',
    jumpInput: 'a time like 1:23 or 90s',
    pauseAtInput: 'a time',
    dlUrl: 'a video URL',
    dlFrom: 'a trim time',
    dlTo: 'a trim time',
    clipAT277: 'a clip time',
    clipBT277: 'a clip time',
    lpLinkIn303: 'a direct media URL',
    lpJump: 'a time',
    lpLoopAT: 'a loop time',
    lpLoopBT: 'a loop time',
    mediaShelfUrl346: 'a media URL',
    ycTime514: 'a time',
    ycSeekVal514: 'a seconds value',
    abFrom: 'an A-B time',
    abTo: 'an A-B time',
    exTimestampStart839: 'a timestamp',
    exTimestampEnd839: 'a timestamp',
    exTimestampDuration860: 'a timestamp',
    exTimestampOffset859: 'a timestamp',
    fiExpected551: 'an expected digest hash',
    fiDigest551: 'a generated digest',
    mediaExportPreview349: 'generated export text',
    wsHeadroomText782: 'generated analysis text',
    wsGainMatchText783: 'generated analysis text',
    wsSummaryText777: 'generated analysis text',
    wsCompareText779: 'generated analysis text',
    reportText: 'generated problem report',
    recapBox: 'generated recap, read only',
    wrecapBox: 'generated recap, read only',
    mrecapBox: 'generated recap, read only',
    arecapBox: 'generated recap, read only',
    lockIn1: 'a passphrase',
    lockIn2: 'a passphrase',
    lockPass322: 'a passphrase'
  };
  // Fields that hold a name, a note or a query and have no dir yet. Each line is an obligation, not a decision.
  const PENDING = [
    'picName266', 'ivRoutineName440', 'ycName514', 'practiceName', 'circuitPresetName421', 'loopSearch419',
    'wordIn271', 'tnoteFindIn383', 'findAllIn388', 'rcQ261', 'rcA261', 'smName262', 'smQuery262', 'prName262',
    'edText262', 'czPhrase262', 'hoTitle263', 'pcName509', 'fmText490', 'ciName500', 'lpSubSearchQ', 'lpChPasteText',
    'offlineSavedName435', 'roughInput490', 'sbWords487', 'sbPhrase487', 'sbOmit487', 'plFilterIn', 'lpGalName492'
  ];

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.waitForTimeout(700);

  const st = await p.evaluate(() => {
    const skip = ['checkbox', 'radio', 'range', 'file', 'hidden', 'number', 'color', 'date', 'time', 'datetime-local', 'button', 'submit', 'reset'];
    const fields = [];
    for (const el of document.querySelectorAll('input, textarea')) {
      const type = (el.getAttribute('type') || (el.tagName === 'TEXTAREA' ? 'textarea' : 'text')).toLowerCase();
      if (skip.includes(type)) continue;
      fields.push({ id: el.id || '(no id)', dir: el.getAttribute('dir'), direction: getComputedStyle(el).direction });
    }
    return fields;
  });

  const byId = {};
  for (const f of st) byId[f.id] = f;

  // 1. Every name in either list is a field on this page. A rename cannot quietly empty a list.
  for (const id of Object.keys(EXEMPT)) assert.ok(byId[id], 'EXEMPT names a field that exists: ' + id + ' (' + EXEMPT[id] + ')');
  for (const id of PENDING) assert.ok(byId[id], 'PENDING names a field that exists: ' + id);

  // 2. No field is in both lists.
  for (const id of PENDING) assert.ok(!(id in EXEMPT), id + ' is not in both lists');

  // 3. An exempt field carries no dir, so a later round cannot turn a time or a URL right to left.
  for (const id of Object.keys(EXEMPT)) {
    assert.equal(byId[id].dir, null, id + ' stays left to right and carries no dir (' + EXEMPT[id] + ')');
    assert.equal(byId[id].direction, 'ltr', id + ' computes left to right (' + EXEMPT[id] + ')');
  }

  // 4. A pending field still has no dir: the day one is fixed, this fails until its entry is deleted.
  for (const id of PENDING) {
    assert.equal(byId[id].dir, null, id + ' is still pending, so it carries no dir yet - remove it from PENDING when it is fixed');
  }

  // 5. Everything else is a text field that must carry dir="auto". A field added next month lands here.
  const fixed = [];
  for (const f of st) {
    if (f.id in EXEMPT) continue;
    if (PENDING.includes(f.id)) continue;
    fixed.push(f.id);
    assert.equal(f.dir, 'auto', f.id + ' holds text a person writes, so it carries dir="auto" (or belongs in EXEMPT with a reason)');
  }

  // 6. And the attribute does what it is there for: with a Hebrew value in the field, it lays out right to left.
  const directions = await p.evaluate((ids) => {
    const out = {};
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) continue;
      const before = el.value;
      el.value = 'שיר ארוך בעברית';
      out[id] = getComputedStyle(el).direction;
      el.value = before;
    }
    return out;
  }, fixed);
  for (const id of fixed) assert.equal(directions[id], 'rtl', id + ' lays a Hebrew value out right to left');

  assert.deepEqual(errors, []);
  console.log('PASS field direction inventory: ' + fixed.length + ' fixed, ' + Object.keys(EXEMPT).length +
    ' exempt with a reason, ' + PENDING.length + ' pending');
}).catch((e) => { console.error(e); process.exitCode = 1; });
