// Round 9180: the help search covers help questions, not the What's new card's own toggle.
//
// "Show earlier additions" is a <details class="faq"> inside the help section, so the search took it for
// a question: it counted in the total, and the What's new card's own paint put it back on screen after
// every query - an unrelated block sitting under a search that matched nothing. A question is a help
// question; a card's toggle is not one.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    if (window.vpExpandSection) {
      const s = document.getElementById('help');
      if (s && s.classList.contains('sec-collapsed')) window.vpExpandSection('help');
    }
  });
  await p.waitForTimeout(600);

  const read = async (query) => {
    await p.fill('#faqSearch', query);
    await p.waitForTimeout(450);
    return p.evaluate((q) => {
      const questions = Array.from(document.querySelectorAll('#help details.faq')).filter((d) => !(d.closest && d.closest('#whatsNewCard')));
      const archive = document.getElementById('wnewArch475');
      const matches = questions.filter((d) => (d.textContent || '').toLowerCase().indexOf(q.toLowerCase()) >= 0);
      return {
        total: questions.length,
        matches: matches.length,
        shown: questions.filter((d) => !d.hidden).length,
        archiveHidden: archive ? archive.hidden : null,
        msg: ((document.getElementById('faqSearchMsg') || {}).textContent || '').trim(),
      };
    }, query);
  };

  const archiveBefore = await p.evaluate(() => { const a = document.getElementById('wnewArch475'); return a ? a.hidden : null; });
  const none = await read('zzz');
  assert.equal(none.matches, 0, 'nothing matches zzz');
  assert.equal(none.shown, 0, 'and no question stays on screen: ' + JSON.stringify(none));
  assert.equal(none.archiveHidden, archiveBefore, 'the archive toggle is left exactly as the card had it, not shown by the search');
  assert.ok(/No question matches/.test(none.msg), 'the message says so: ' + JSON.stringify(none.msg));

  const some = await read('download');
  assert.ok(some.matches > 0, 'download matches questions (' + some.matches + ')');
  assert.equal(some.shown, some.matches, 'and exactly the matches are on screen: ' + JSON.stringify(some));
  assert.ok(some.msg.indexOf(String(some.matches)) === 0, 'the count names the matches: ' + JSON.stringify(some.msg));

  // Clearing puts every question back.
  const cleared = await read('');
  assert.equal(cleared.shown, cleared.total, 'clearing shows every question again: ' + JSON.stringify(cleared));

  assert.deepEqual(errors, []);
  console.log('PASS the help search counts and shows help questions only (' + some.total + ' questions)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
