/* Round 6134 (w2): round 6132 guards the aria-labels of the settings surface; this guards the words
   themselves. With every section open, a library row seeded so the panels that build on first data
   are built, and the app in Hindi, no visible text may be English only - except data (a video's own
   title), URLs and timestamp examples.
   Measured before writing this: 0 English text nodes across the open surface, with and without the
   seeded row, so it is a guard rather than a fix. It is the text counterpart of 6132 and the two are
   deliberately separate: a string can be translated in its label and not on screen, or the reverse. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const TITLE = 'Seeded video 6134';
  await p.addInitScript((title) => {
    try {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [{ id: 'dQw4w9WgXcQ', title: title, t: 12, done: false }],
        favs: [{ id: 'dQw4w9WgXcQ', title: title }],
        queue: [{ id: 'dQw4w9WgXcQ', title: title }],
        later: [],
      }));
    } catch (e) {}
  }, TITLE);
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=6134');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  // a local file, so the panels that only exist for one (the picture-look block among them) are
  // built and visible: without it they stay hidden and the sweep would be measuring nothing there
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && v.readyState >= 1; });
  // Round (w6): the language pack arrives asynchronously (__vpSetLangOnce waits on __vpNeedLang before it applies
  // the language), so a fixed 600 ms read the page mid-flight - this guard printed 69, 310 and 69 again on the same
  // clean tree. Wait for the language to be applied, then for the sweep's own count to stop moving, and only then
  // measure. No fixed sleeps: both waits are on the page's own state.
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, {timeout: 30000});
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.evaluate(() => { if (window.vpExpandSection) document.querySelectorAll('section.sec-collapsed, section.collapsible').forEach((sec) => { if (sec.id) { try { window.vpExpandSection(sec.id); } catch (e) {} } }); });
  const countEnglish = () => p.evaluate(() => {
    const EXEMPT = [/^https?:\/\//, /^vp-[a-z0-9.\-]+$/i, /^0:00/, /^1:23/, /^HD Video Player/,
      /\.(mp4|webm|mov|mkv|m4v|mp3|wav|m4a|ogg|srt|vtt)$/i, /^\d+(\.\d+)? (kHz|Hz|MB|GB|px|ms)$/, /^\u{1F319} Nightcore$/];
    let n = 0;
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    while (walk.nextNode()) {
      const t = (walk.currentNode.nodeValue || '').trim();
      if (t.length < 3) continue;
      if (/[\u0900-\u097F\u0A80-\u0AFF]/.test(t)) continue;
      if (!/[A-Za-z]{3}/.test(t)) continue;
      if (EXEMPT.some((re) => re.test(t))) continue;
      n++;
    }
    return n;
  });
  let last = -1, stable = 0;
  for (let i = 0; i < 40 && stable < 2; i++) {
    await p.waitForTimeout(250);
    const now = await countEnglish();
    stable = (now === last) ? stable + 1 : 0;
    last = now;
  }

  // Round 15431 (w2, guard hygiene): this read document.body.textContent, which includes the page's own inline script, so a
  // row that was never built still passed as long as the title appeared anywhere in the document - and the sweep below
  // then measured a surface with no seeded row on it. Measured: with the row taken out and the title left in a script,
  // body.textContent still said true while no list held the row. The row is read where a person reads it now: the list's
  // own text (textContent, because a collapsed list is off-screen and innerText answers "" for it).
  const seededIn = await p.evaluate((title) => ['histList', 'favList', 'queueList', 'laterList']
    .filter((id) => { const el = document.getElementById(id); return el && (el.textContent || '').includes(title); }), TITLE);
  assert.ok(seededIn.length > 0, 'the seeded library row was built before the sweep (found in ' + JSON.stringify(seededIn) + ')');

  const found = await p.evaluate((title) => {
    // data and hardware, not words to translate: a file name, a unit, a preset's own name, and the
    // key caps in the shortcut list - a key is printed the way it is printed on the keyboard, in
    // every language, which is why the list translates the description and not the key
    const EXEMPT = [/^https?:\/\//, /^vp-[a-z0-9.\-]+$/i, /^0:00/, /^1:23/, /^HD Video Player/,
      /\.(mp4|webm|mov|mkv|m4v|mp3|wav|m4a|ogg|srt|vtt)$/i, /^\d+(\.\d+)? (kHz|Hz|MB|GB|px|ms)$/, /^🌙 Nightcore$/];
    const out = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walk.nextNode())) {
      const text = (node.nodeValue || '').trim();
      if (text.length < 6) continue;
      if (/[\u0900-\u097F\u0A80-\u0AFF]/.test(text)) continue;
      if (!/[A-Za-z]{3}/.test(text)) continue;
      if (text === title) continue; // a video's own name is data
      if (EXEMPT.some((re) => re.test(text))) continue;
      const el = node.parentElement;
      if (!el || el.closest('[aria-hidden="true"]')) continue;
      if (el.closest('#scBox')) continue; // the key caps there are keyboard labels, not prose
      if (!el.getClientRects().length) continue;
      out.push([el.id || String(el.className).slice(0, 22) || el.tagName, text.slice(0, 70)]);
    }
    return out;
  }, TITLE);

  if (found.length) {
    console.error('FAIL: ' + found.length + ' visible strings stay English in Hindi:');
    found.forEach((f) => console.error(' - #' + f[0] + ' = ' + JSON.stringify(f[1])));
    throw new Error('panel text does not follow the language');
  }
  console.log('Round 6134 panel text: no visible string stays English with every section open in Hindi');
});
