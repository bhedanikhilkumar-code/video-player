// Nine copy paths answer a refused clipboard with "Could not copy - select the text and copy it by hand."
// That sentence makes a claim about the screen: the text is there and selectable. The thirty chips use the
// other sentence ("Could not copy. Try again.") because nothing of theirs is on screen. This test drives each
// of the nine, refuses the clipboard on both routes, and asserts the claim it makes: a holder on screen, and
// the text it names inside it. Round 8420.
//
// Which half is which. Eight of the nine are driven here end to end: the four recap boxes, the session run
// sheet's list, the handoff dialog, the QR dialog and the chapter list. The ninth, share from this chapter,
// is read from source instead. Its rows come from the chapter fetch and it needs the loaded player's
// duration, both of which the harness refuses, so the chip never paints and its handler returns before it
// copies. What that leaves unproven is the call itself, not the dialog: the dialog is the same vpAsk the
// handoff chip calls, and the handoff chip is driven above with that dialog on screen and the link inside it.
// The options it passes are compared with the handoff chip's, so the only gap left is the one line joining
// the chapter chip to that call. A stub player would close none of it - it would prove the stub's duration,
// not the app's - and it would add a second thing that can drift from the real player.
const assert = require('node:assert/strict');
const PRECISE = /select the text and copy it by hand/;
const VIDEO = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const clear = () => p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });

  await p.evaluate((v) => {
    const t = Date.now();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'aaaaaaaaaaa', title: 'one' }, { id: 'bbbbbbbbbbb', title: 'two' }, { id: 'ccccccccccc', title: 'three' }],
      hist: [
        { id: v, title: 'Today one', ts: t - 3600e3 },
        { id: 'aaaaaaaaaaa', title: 'Today two', ts: t - 7200e3 },
        { id: 'bbbbbbbbbbb', title: 'Yesterday', ts: t - 30 * 3600e3 }
      ]
    }));
    const d = new Date(); const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const days = {}; days[key] = 3600;
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3600, plays: 2, videos: {}, days: days }));
  }, VIDEO);
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);

  await p.locator('#linkInput').fill('https://youtu.be/' + VIDEO);
  await p.locator('#loadBtn').click();
  await p.waitForTimeout(1200);

  // Both routes refuse: the helper falls back to execCommand, and a fallback that succeeds is a real copy.
  await p.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('denied')) } });
    document.execCommand = () => false;
  });

  const results = [];
  async function drive(name, open, click, holder) {
    await clear();
    if (open) { await p.evaluate(open); await p.waitForTimeout(250); }
    const mounted = await p.evaluate((sel) => { const b = document.querySelector(sel); return !!(b && !b.hidden && !b.disabled); }, click);
    if (!mounted) { results.push({ name, mounted: false }); return; }
    await p.evaluate((sel) => { const b = document.querySelector(sel); if (b) b.click(); }, click);
    await p.waitForTimeout(400);
    const said = await toast();
    const held = await p.evaluate(holder);
    results.push({ name, mounted: true, said, held });
  }

  // The four recap panels: each copy fills the read-only box beside it and copies that same text.
  const recaps = [
    ['recapBtn', 'recapCopy', 'recapBox', "today's recap"],
    ['wrecapBtn', 'wrecapCopy', 'wrecapBox', 'week recap'],
    ['mrecapBtn', 'mrecapCopy', 'mrecapBox', 'month recap'],
    ['arecapBtn', 'arecapCopy', 'arecapBox', 'all-time recap']
  ];
  for (const [btn, copy, box, name] of recaps) {
    await drive(name,
      new Function(`const b = document.getElementById('${btn}'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click();`),
      '#' + copy,
      new Function(`const b = document.getElementById('${box}');
        const vis = (e) => !!e && e.getBoundingClientRect().width > 1 && getComputedStyle(e).display !== 'none';
        const panel = b && b.closest('.pl-paste');
        return { onScreen: vis(b) && !!panel && !panel.hidden, len: b ? b.value.length : 0, head: b ? b.value.slice(0, 40) : '' };`));
  }

  // The session run sheet: its plan is on screen as an ordered list, not in a box.
  await drive('session run sheet',
    () => { const c = document.getElementById('sessionSheet'); if (c) { c.open = true; const s = c.querySelector('summary'); if (s) s.click(); } },
    '#sheetCopy',
    () => {
      const vis = (e) => !!e && e.getBoundingClientRect().width > 1 && getComputedStyle(e).display !== 'none';
      const ol = document.getElementById('sheetRows');
      return { onScreen: vis(ol), rows: ol ? ol.children.length : 0, head: ol ? ol.textContent.trim().slice(0, 40) : '' };
    });

  // Continue on another device: on refusal it opens a read-only dialog holding the link.
  await drive('handoff link',
    () => { const b = [...document.querySelectorAll('button')].find((x) => /Continue on another device/.test(x.textContent || '')); if (b) b.id = 'handoffBtn410'; },
    '#handoffBtn410',
    () => {
      const vis = (e) => !!e && e.getBoundingClientRect().width > 1 && getComputedStyle(e).display !== 'none';
      const bg = document.getElementById('vpAskBg');
      const inp = bg && bg.querySelector('input,textarea');
      return { onScreen: vis(bg), len: inp ? inp.value.length : 0, head: inp ? inp.value.slice(0, 40) : '' };
    });

  // The QR handoff dialog: its link line sits on screen beside the copy chip.
  await drive('QR handoff link',
    () => { const b = document.getElementById('handoffQr410'); if (b) b.click(); },
    'dialog[open] button.chip',
    () => {
      const vis = (e) => !!e && e.getBoundingClientRect().width > 1 && getComputedStyle(e).display !== 'none';
      const dlg = document.querySelector('dialog[open]');
      const lt = dlg && dlg.querySelector('.vp-qrlink3392');
      return { onScreen: vis(dlg) && vis(lt), len: lt ? lt.textContent.length : 0, head: lt ? lt.textContent.slice(0, 40) : '' };
    });

  // Share from this chapter cannot be driven here: the chip compares the chapter list's id with the loaded
  // video's own id and needs a duration, and both come from the YouTube player the harness refuses to load.
  // So its refusal is checked at the source: the sentence tells the person to select the text, and this chip
  // has to put the link on screen when the copy fails, the way the handoff chip already does.
  const src = require('node:fs').readFileSync(process.env.VP_TEST_HTML || require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  const chapShare = src.slice(src.indexOf('sh410.addEventListener("click"'), src.indexOf('sh410.addEventListener("click"') + 900);
  assert.match(chapShare, /Could not copy - select the text and copy it by hand/, 'the chapter-link refusal keeps the precise sentence');
  assert.match(chapShare, /if \(!ok && typeof window\.vpAsk === "function"\) window\.vpAsk\(T\("Copy this link"\), link, \{ readonly: true, okLabel: T\("Done"\) \}\)/,
    'and shows the link it names, so the advice can be followed: ' + JSON.stringify(chapShare.slice(0, 200)));
  // The other half: the dialog it calls is the one the handoff chip calls, and that one is driven above.
  const handoffSrc = src.slice(src.indexOf('vpCopySafe(link,function(ok){'), src.indexOf('vpCopySafe(link,function(ok){') + 400);
  const opts = (t) => (/\(([^)]*readonly[^)]*)\)/.exec(t) || [])[1];
  assert.equal(opts(chapShare), opts(handoffSrc),
    'the chapter chip opens the same read-only dialog with the same button as the handoff chip: ' + JSON.stringify([opts(chapShare), opts(handoffSrc)]));
  assert.equal(typeof (await p.evaluate(() => typeof window.vpAsk)), 'string', 'vpAsk is a live global, not a name in a comment');
  const handoffHeld = results.find((r) => r.name === 'handoff link');
  assert.ok(handoffHeld && handoffHeld.held && handoffHeld.held.onScreen && handoffHeld.held.len > 0,
    'the dialog the chapter chip calls was shown on screen with the link inside it by the driven handoff path: ' + JSON.stringify(handoffHeld && handoffHeld.held));
  results.push({ name: 'share from this chapter', mounted: 'source-checked', sourceOnly: true });

  // Copy the chapter list of a local file. The list is on screen as li.ch-item rows beside the chip,
  // so a chapter is added first through the card's own add button.
  await p.locator('#lpFile').setInputFiles(require('./round548-video-fixture.cjs')());
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const b = document.getElementById('lpChAdd');
    const card = b && b.closest('details'); if (card) card.open = true;
    if (b && !b.disabled) b.click();
  });
  await p.waitForTimeout(600);
  await clear();
  const listMounted = await p.evaluate(() => {
    const b = document.getElementById('lpChCopy');
    const card = b && b.closest('details'); if (card) card.open = true;
    return !!(b && !b.hidden && !b.disabled);
  });
  if (listMounted) {
    await p.evaluate(() => document.getElementById('lpChCopy').click());
    await p.waitForTimeout(400);
    results.push({
      name: 'chapter list', mounted: true, said: await toast(),
      held: await p.evaluate(() => {
        const vis = (e) => !!e && e.getBoundingClientRect().width > 1 && getComputedStyle(e).display !== 'none';
        const rows = [...document.querySelectorAll('#lpChList li.ch-item')].filter(vis);
        return { onScreen: rows.length > 0, rows: rows.length, head: rows.map((r) => r.textContent.trim()).join(' | ').slice(0, 40) };
      })
    });
  } else results.push({ name: 'chapter list', mounted: false });

  console.log(JSON.stringify(results, null, 1));

  const broken = results.filter((r) => r.mounted && !r.sourceOnly && (!PRECISE.test(r.said) || !r.held || !r.held.onScreen || !(r.held.len || r.held.rows)));
  assert.deepEqual(broken, [], 'every precise-advice copy path has the text it tells you to select on screen: ' + JSON.stringify(broken));
  const unmounted = results.filter((r) => r.mounted === false).map((r) => r.name);
  assert.deepEqual(unmounted, [], 'all nine copy paths were reachable: ' + JSON.stringify(unmounted));

  assert.deepEqual(errors, []);
  console.log('PASS the nine "select the text" copy paths all hold the text they name');
}).catch((e) => { console.error(e); process.exitCode = 1; });
