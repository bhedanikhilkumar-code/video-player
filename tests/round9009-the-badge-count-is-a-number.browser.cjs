const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Round 9009: the badges line said "One of 13 earned" at one and "2 of 13 earned" at two, so the
  // same count changed shape as a person earned badges. A counter reads as a number in both states;
  // prose sentences keep the word, which is why the shared helper's default is untouched.
  const seed = async (lang, earned) => {
    await p.evaluate((a) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      const badges = {};
      a.earned.forEach((id, i) => { badges[id] = true; });
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: a.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 600, plays: 1, firstDay: a.first, videos: {}, days: {}, hours: {} }));
    }, { lang, earned, first: new Date().toISOString().slice(0, 10) });
    // A reload rather than a second boot(): the storage has to be re-read, and a boot() on an already
    // loaded page leaves the previous seed in the render.
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    return p.evaluate(() => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      const el = document.getElementById('badgesLab');
      return el ? el.textContent.replace(/\u00a0/g, ' ').trim() : '';
    });
  };

  await boot();
  const one = await seed('en', ['b1']);
  assert.match(one, /1 of 13 earned/, 'one badge should read "1 of 13 earned", got ' + JSON.stringify(one));
  assert.ok(!/One of/.test(one), 'one badge should not spell the count as a word, got ' + JSON.stringify(one));

  // The two-badge state is pinned through the helper rather than the card: which badges a fixture earns
  // is decided by the badge rules, and seeding a second real one would test those rules instead of this
  // sentence. The card's own many-state uses exactly this call with n = 2.
  const many = await p.evaluate(() => window.__vpCountLine('1 of {total} earned', '{n} of {total} earned', 2, { n: 2, total: 13 }));
  assert.equal(many, '2 of 13 earned', 'two badges should read "2 of 13 earned", got ' + JSON.stringify(many));

  // The prose case the helper's default exists for: a sentence still gets the word at one.
  const prose = await p.evaluate(() => window.__vpCountLine('One of {total} questions', '{n} of {total} questions', 1, { n: 1, total: 3 }));
  assert.equal(prose, 'One of 3 questions', 'a prose sentence should still say "One of 3", got ' + JSON.stringify(prose));

  // Hindi keeps the singular verb its grammar needs for a count of one, with the digit.
  const hi = await seed('hi', ['b1']);
  assert.match(hi, /13 \u092e\u0947\u0902 \u0938\u0947 1 \u092e\u093f\u0932\u093e/, 'the Hindi badge line should carry the digit and the singular verb, got ' + JSON.stringify(hi));

  console.log('PASS 9009: the badge count is a number at one, its many form reads 2 of 13, a prose sentence keeps its word, and Hindi keeps its singular verb');
});
