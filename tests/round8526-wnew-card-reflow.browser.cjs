/* Round 8526: the What's new card changed the page's height every 100ms while it sat there.

   Measured before this round, on the settings page with low-fx on: #whatsNewCard went 2639 to 2582 and the
   settings body 13918 to 13861 between two reads 400ms apart - a 57px change per cycle, 79 elements changing
   height, document height 27648 to 27555 and still moving ten seconds later (scrollY sampled every 500ms ran
   20436 to 21013 without settling). The driver is the card's own staggered announcements: each one unshifts a
   feature onto the front of WNEW and the list re-renders, and a name that wraps to two lines on one entry and
   one line on the next changes how tall the card is. The rows are keyed and reused (round 5546) and the render
   is skipped while the card is hidden (round 8321), so what is left is real content changing - the motion the
   card is for - taking the layout with it.

   The fix keeps the motion and removes the reflow: a row's name reserves two lines whether it uses one or two,
   so the card is the same height whatever is cycling through it. Nothing is frozen and no entry is dropped.

   The assertions, in the order they matter: the document height is identical across the whole window; the
   card's own height is identical across it; the highlighted entry still changes (a frozen list would pass the
   first two and fail this one); and a control below the card keeps its document position, which is what a
   person reading the page actually experiences. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true, theme:'light'})); });
  await p.goto(origin + '?cb=wnew8526', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);
  // The card lives in the Help section, which ships collapsed: at 0fr its rows have no layout box and there is
  // nothing to measure. Open it with its own toggle.
  await p.evaluate(() => {
    const sec = document.getElementById('help');
    if (sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
    document.documentElement.style.scrollBehavior = 'auto';
    document.documentElement.classList.add('low-fx');
    document.querySelectorAll('details').forEach(d => { d.open = true; });
  });
  await p.waitForTimeout(600);

  const sample = () => p.evaluate(() => {
    const card = document.getElementById('whatsNewCard');
    const ul = document.getElementById('whatsNewList');
    const btn = document.getElementById('guestBtn339');
    const names = [...ul.querySelectorAll('.wnew-name')].map(n => n.textContent);
    return {
      docH: document.documentElement.scrollHeight,
      cardH: Math.round(card.getBoundingClientRect().height),
      first: names[0] || '',
      names: names.length,
      btnDoc: btn ? Math.round(btn.getBoundingClientRect().top + scrollY) : null
    };
  });

  const seen = [];
  for (let i = 0; i < 22; i++) { seen.push(await sample()); await p.waitForTimeout(500); }

  const docHs = seen.map(s => s.docH);
  const cardHs = seen.map(s => s.cardH);
  const btnDocs = seen.map(s => s.btnDoc).filter(v => v !== null);
  const firsts = new Set(seen.map(s => s.first));
  const span = (a) => Math.min(...a) + '..' + Math.max(...a);
  const detail = { samples: seen.length, docH: span(docHs), cardH: span(cardHs), btnDoc: span(btnDocs), distinctFirst: firsts.size, rows: seen[0].names };

  assert.equal(Math.max(...docHs), Math.min(...docHs), 'the document height changed while the page sat still: ' + span(docHs) + ' ' + JSON.stringify(detail));
  assert.equal(Math.max(...cardHs), Math.min(...cardHs), 'the card height changed while the page sat still: ' + span(cardHs) + ' ' + JSON.stringify(detail));
  assert.ok(firsts.size > 1, 'the list never changed, so the motion the card is for is gone: ' + JSON.stringify(detail));
  assert.equal(Math.max(...btnDocs), Math.min(...btnDocs), 'the control below the card moved in the document: ' + span(btnDocs) + ' ' + JSON.stringify(detail));
  console.log('WREF ' + JSON.stringify(detail));
  console.log('PASS 8526: the What\'s new card keeps one height across its cycle, the entries still change, and nothing below it moves');
});
