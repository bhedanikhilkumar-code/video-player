// tag:name and has:tag filter the library by a tag, but the row they returned said nothing
// about the tag that put it there - it read like any other row. While a tag is why the row
// matched, the matching tags now show under the title with the matched run marked.
// Round 5560.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], hist: [],
      favs: [mk('bbbbbbbbb01', 'Alpha clip', 20), mk('bbbbbbbbb02', 'Beta clip', 25)]
    }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ 'bbbbbbbbb01': ['exam', 'maths'], 'bbbbbbbbb02': ['sport'] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  const state = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#favList > li')].filter(li => li.style.display !== 'none' && !li.querySelector('.lib-empty'));
    return {
      msg: document.getElementById('libSearchMsg').textContent.trim(),
      titles: rows.map(li => (li.querySelector('.lib-open span span') || {}).textContent),
      tags: rows.map(li => { const n = li.querySelector('.lib-taghit5560'); return n ? { text: n.textContent.trim(), marks: [...n.querySelectorAll('.lshl5558')].map(s => s.textContent) } : null; })
    };
  });
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(450); };

  // tag:exam pulls the tagged row and says why
  await type('tag:exam');
  const one = await state();
  assert.deepEqual(one.titles, ['Alpha clip'], 'only the tagged row comes back (' + one.titles.join(' | ') + ')');
  assert.ok(one.tags[0], 'and it carries a tag line');
  assert.equal(one.tags[0].text, 'Tag: exam', 'the line names the tag the filter asked for, not every tag on the row (' + one.tags[0].text + ')');
  assert.deepEqual(one.tags[0].marks, ['exam'], 'with the matched run marked (' + one.tags[0].marks.join(',') + ')');

  // a leave-out tag still hides its row, and nothing is shown for it
  await type('tag:exam -tag:maths');
  const neg = await state();
  assert.equal(neg.titles.length, 0, 'the row with the left-out tag is gone (' + neg.titles.join(' | ') + ')');
  assert.equal(neg.tags.length, 0, 'and nothing is shown');

  // has:tag on its own shows every tag the row carries
  await type('has:tag');
  const any = await state();
  assert.equal(any.titles.length, 2, 'both tagged rows come back (' + any.titles.join(' | ') + ')');
  assert.deepEqual(any.tags.map(t => t && t.text), ['Tag: exam, maths', 'Tag: sport'], 'each shows its own tags (' + any.tags.map(t => t && t.text).join(' | ') + ')');
  assert.deepEqual(any.tags.flatMap(t => t ? t.marks : []), [], 'and has:tag marks no run, because no tag word was typed');

  // a plain word does not match a tag, and leaves no tag line behind
  await type('exam');
  const plain = await state();
  assert.equal(plain.titles.length, 0, 'a plain word does not reach tags (' + plain.msg + ')');
  assert.equal(plain.tags.length, 0, 'and no tag line is left from the last query');

  // clearing the box leaves nothing behind
  await type('');
  const cleared = await p.evaluate(() => ({
    lines: document.querySelectorAll('#favList .lib-taghit5560').length,
    cls: document.querySelectorAll('#favList .has-taghit5560').length
  }));
  assert.equal(cleared.lines, 0, 'no tag line is left behind');
  assert.equal(cleared.cls, 0, 'and no row is left wrapped');

  assert.deepEqual(errors, []);
  console.log('PASS a tag-only match shows the tag with the marked run');
});
