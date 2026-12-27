// Round 9439: the bin's 30-day line spoke for the whole bin. A row whose shape this build cannot read is dropped by the same
// load and went unnamed, so the one line a person reads about the bin read as the complete account of what left it. The bin
// is the one place someone goes to recover what they regret deleting, so both losses are named, each in its own words.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const line = () => p.evaluate(() => { const e = document.getElementById('libError'); return e && !e.hidden ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
  const binRows = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-bin.v1') || '[]') || []).length);
  const seed = (rows, lang) => p.evaluate(({ r, l }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l || 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-bin.v1', JSON.stringify(r));
  }, { r: rows, l: lang });
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800); };
  const day = 86400000;
  const fresh = { list: 'favs', at: Date.now() - day, item: { id: 'freshrow001', title: 'Fresh' } };
  const aged = { list: 'favs', at: Date.now() - 40 * day, item: { id: 'oldrow00001', title: 'Old one' } };
  const unread = { list: 'favs', at: Date.now() - 40 * day, item: { id: 'bad' } };   // id too short: this build cannot read it
  await boot();
  // an unreadable row alone: named, and not as the 30-day rule
  await seed([fresh, unread]);
  await boot2();
  assert.equal(await binRows(), 1, 'the unreadable row is dropped by the load');
  assert.equal(await line(), '1 entry in the recently removed list could not be read and was dropped.', 'and named in its own words: ' + JSON.stringify(await line()));
  assert.ok(!/keeps 30 days/.test(await line()), 'without blaming the 30-day rule: ' + JSON.stringify(await line()));
  // an aged row alone: the 30-day line, and nothing about reading
  await seed([fresh, aged]);
  await boot2();
  assert.equal(await line(), 'The recently removed list keeps 30 days - the oldest item was dropped.', 'the aged row keeps its own sentence: ' + JSON.stringify(await line()));
  assert.ok(!/could not be read/.test(await line()), 'and does not claim a row was unreadable: ' + JSON.stringify(await line()));
  // both at once: both said
  await seed([fresh, aged, unread]);
  await boot2();
  const both = await line();
  assert.equal(await binRows(), 1, 'two rows went, one fresh stays');
  assert.match(both, /keeps 30 days - the oldest item was dropped\./, 'the aged loss is named: ' + JSON.stringify(both));
  assert.match(both, /1 entry in the recently removed list could not be read and was dropped\./, 'and so is the unreadable one: ' + JSON.stringify(both));
  // two unreadable rows read as two
  await seed([fresh, unread, { list: 'later', at: Date.now() - 400 * day, item: { title: 'no id' } }]);
  await boot2();
  assert.equal(await line(), '2 entries in the recently removed list could not be read and were dropped.', 'two read as two: ' + JSON.stringify(await line()));
  // a bin nothing happened to stays silent
  await seed([fresh]);
  await boot2();
  assert.equal(await line(), '', 'a healthy bin says nothing: ' + JSON.stringify(await line()));
  // translated
  for (const lang of ['hi', 'gu']) {
    await seed([fresh, unread], lang);
    await boot2();
    const t = await line();
    assert.ok(t && !/could not be read/.test(t), lang + ': the unreadable sentence is translated: ' + JSON.stringify(t));
  }
  console.log('PASS the bin names a row it cannot read');
}).catch(e => { console.error(e); process.exitCode = 1; });
