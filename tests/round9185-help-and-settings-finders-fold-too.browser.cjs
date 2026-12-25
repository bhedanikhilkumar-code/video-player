// Round 9185: the help search and the settings list's filter fold both spellings too.
//
// Round 9184 gave the shortcut sheet's finder the fold the palette and the caption search already had, and
// left the other two finders comparing raw text. In Hindi that is a visible miss: the help questions are
// written with the nukta, so "फ़ाइल" finds four of them and "फाइल" finds none, while the questions on
// screen carry the word. The settings list behind the sheet has the same comparison.
//
// Both ask the one fold now, so every finder in the app answers the same word the same way.
const assert = require('node:assert/strict');

const number = (s) => { const m = String(s).match(/\d+/g); return m ? Number(m[m.length - 1]) : -1; };

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const help = async (word) => p.evaluate((w) => {
    const box = document.getElementById('faqSearch'), msg = document.getElementById('faqSearchMsg');
    box.value = w; box.dispatchEvent(new Event('input', { bubbles: true }));
    return msg.textContent.trim();
  }, word);
  const helpPlain = await help('फाइल');
  const helpNukta = await help('फ़ाइल');
  assert.ok(number(helpNukta) > 0, 'the nukta spelling finds help questions (' + helpNukta + ')');
  assert.ok(number(helpPlain) > 0, 'the plain spelling finds them too (' + helpPlain + ')');
  assert.equal(number(helpPlain), number(helpNukta), 'both spellings find the same questions');

  // The settings list's own filter, in the same words.
  const list = async (word) => p.evaluate((w) => {
    const inp = document.getElementById('scFind');
    inp.value = w; inp.dispatchEvent(new Event('input', { bubbles: true }));
    return document.getElementById('scFindCount').textContent.trim();
  }, word);
  const listPlain = await list('फाइल');
  const listNukta = await list('फ़ाइल');
  assert.ok(number(listNukta) > 0, 'the nukta spelling finds settings rows (' + listNukta + ')');
  assert.equal(number(listPlain), number(listNukta), 'and so does the plain spelling (' + listPlain + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the help search and the settings filter fold both spellings');
}).catch((e) => { console.error(e); process.exitCode = 1; });
