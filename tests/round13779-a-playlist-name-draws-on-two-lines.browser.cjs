// Round 13779 (w17): a full-length playlist name is readable on a 320 screen, and the row it grows does not push the list.
//
// Measured on the tip at the current main: #plName caps a name at 40 characters, the row drew it on one line with an
// ellipsis, and at 320 wide with larger text on the label was 242 px wide holding 317 px of text - the last seven
// characters of a full-length name were unreadable, so two names differing only at the end looked the same.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // both at the field's own cap of 40 characters, identical for the first 33 - the case the ellipsis made indistinguishable
  const A = 'Sunday evening listening playlist alpha7';
  const B = 'Sunday evening listening playlist beta88';
  // a name the 40-character field cannot produce, reachable through a shared playlist link (?pl=) - the row must not grow
  const LONG = 'Sunday evening listening playlist with a very long stored name kept from an older version of the app';
  await p.addInitScript((LONG) => {
    try {
      const mkId = (i) => ('wraprow' + i).padEnd(11, 'x').slice(0, 11);
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', bigText: true }));
      const queue = [];
      for (let i = 0; i < 3; i++) queue.push({ id: mkId(i), title: 'Video ' + i, ts: Date.now() - i * 60000, t: 10, dur: 100 });
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue, later: [] }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: LONG, items: [] }]));
    } catch (e) {}
  }, LONG);
  await boot();
  await p.waitForTimeout(1600);
  await p.setViewportSize({ width: 320, height: 720 });
  await p.evaluate(() => { document.documentElement.classList.add('big-text'); document.querySelectorAll('details').forEach((d) => { d.open = true; }); const l = document.getElementById('library'); if (l) l.scrollIntoView({ block: 'start' }); });
  await p.waitForTimeout(900);
  // the two names go in through the card's own field and button, the path a person uses
  for (const nm of [A, B]) {
    await p.fill('#plName', nm);
    await p.evaluate(() => { const b = document.getElementById('plSaveBtn'); if (b) b.click(); });
    await p.waitForTimeout(900);
  }
  const r = await p.evaluate(({ A, B }) => {
    const ul = document.getElementById('plList');
    const rows = ul ? [...ul.querySelectorAll('li')] : [];
    const read = rows.map((li) => {
      const nm = li.querySelector('.pl-name');
      const lb = li.getBoundingClientRect();
      const nb = nm ? nm.getBoundingClientRect() : null;
      const cs = nm ? getComputedStyle(nm) : null;
      return { name: nm ? (nm.textContent || '').trim() : null, full: nm ? (nm.textContent || '') : null,
        liTop: Math.round(lb.top), liBottom: Math.round(lb.bottom), liH: Math.round(lb.height),
        labelW: nb ? Math.round(nb.width) : null, labelH: nb ? Math.round(nb.height) : null,
        cut: nm ? (nm.scrollWidth > nm.clientWidth + 1 || nm.scrollHeight > nm.clientHeight + 1) : null, scrollH: nm ? nm.scrollHeight : null, clientH: nm ? nm.clientHeight : null, scrollW: nm ? nm.scrollWidth : null, clientW: nm ? nm.clientWidth : null,
        lines: cs ? Math.round((nb.height) / parseFloat(cs.lineHeight || cs.fontSize)) : null,
        whiteSpace: cs ? cs.whiteSpace : null, lineHeight: cs ? parseFloat(cs.lineHeight || cs.fontSize) : null,
        title: nm ? nm.getAttribute('title') : null };
    });
    const listScroll = ul ? ul.scrollHeight : null;
    const listClient = ul ? ul.clientHeight : null;
    const overlap = read.some((x, i) => i > 0 && x.liTop < read[i - 1].liBottom - 1);
    return { rows: read, overlap, listScroll, listClient, listOver: ul ? ul.scrollWidth > ul.clientWidth + 1 : null };
  }, { A, B });
  const problems = [];
  if (!r.rows.length) problems.push('no playlist rows were painted, so nothing was measured');
  const named = r.rows.filter((x) => x.name === A || x.name === B);
  if (named.length !== 2) problems.push('the two playlists did not both paint: ' + JSON.stringify(r.rows.map((x) => x.name)));
  if (A.length !== 40 || B.length !== 40) problems.push('the names are not at the 40-character cap: ' + A.length + ' and ' + B.length);
  for (const x of named) {
    if (x.cut) problems.push('the name "' + x.name + '" is cut: its content is ' + x.scrollW + ' x ' + x.scrollH + ' in a ' + x.labelW + ' x ' + x.clientH + ' label');
    if (x.title !== x.name) problems.push('the title attribute does not carry the whole name: ' + JSON.stringify(x.title));
  }
  // the case that makes it matter: two names that differ only after character 33 must be distinguishable
  if (named.length === 2 && named[0].name === named[1].name) problems.push('the two names read the same');
  if (r.overlap) problems.push('a row grew into the row below it');
  if (r.listOver) problems.push('the list overflows horizontally at 320');
  // the neighbour side of the rule: the row keeps its shape, and nothing grows out of the list
  const tall = r.rows.filter((x) => x.liH > 160);
  if (tall.length) problems.push('a row grew past two lines and a row of controls: ' + JSON.stringify(tall.map((x) => [String(x.full).slice(0, 24), x.liH])));
  const stored = r.rows.find((x) => x.full === LONG);
  if (!stored) problems.push('the playlist with a name longer than the field allows did not paint: ' + JSON.stringify(r.rows.map((x) => String(x.full).slice(0, 20))));
  else if (stored.labelH > stored.lineHeight * 2 + 2) problems.push('a name longer than the field allows grew its row to ' + stored.labelH + ' px of text over a ' + stored.lineHeight + ' px line');
  if (r.listScroll > r.listClient + 1) problems.push('the list hides ' + (r.listScroll - r.listClient) + ' px of its own rows: scrollHeight ' + r.listScroll + ' over clientHeight ' + r.listClient);
  console.log(JSON.stringify(r).slice(0, 1200));
  if (problems.length) { console.error('FAIL - a full-length playlist name cannot be read on a 320 screen:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS a 40-character playlist name draws in full on a 320 screen with larger text, two names that differ only at the end stay distinguishable, and the row does not grow into the row below it.');
});
