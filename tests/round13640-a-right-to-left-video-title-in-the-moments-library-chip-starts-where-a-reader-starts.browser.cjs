// Round 13640 (w17): a right-to-left video title in the moments library chip starts where a reader starts, and the
// video, the time and the count stay on the chip's first line with it.
//
// Measured on the tip at 3affecd8, 390 and 320 px, with an 84-character Hebrew custom title on the video and one saved
// moment: #momLibList378 painted one chip 290 px wide at 390 and 234 px at 320, and the title's first character sat at
// x 564 (390) and x 557 (320) - past the chip's right edge - with its last character inside. The chip laid the page's
// left-to-right direction over one run holding the icon, the title, the time and the count, so the ellipsis fell on the
// right, which for a Hebrew title is the end a reader starts from. Round 13630 boxed the moment name on the line below;
// this line was left alone.
const assert = require('node:assert/strict');
const VID = 'M7lc1UVf-VE';
const TITLE = '\u05e9\u05dc\u05d5\u05dd \u05e2\u05d5\u05dc\u05dd \u05d6\u05d4 \u05e9\u05dd \u05e1\u05e8\u05d8 \u05d0\u05e8\u05d5\u05da \u05de\u05d0\u05d5\u05d3 \u05e9\u05e6\u05e8\u05d9\u05da \u05dc\u05d7\u05ea\u05d5\u05da \u05db\u05d0\u05df \u05d5\u05e2\u05d5\u05d3 \u05de\u05dc\u05d9\u05dd \u05db\u05d3\u05d9 \u05e9\u05d4\u05e9\u05dd \u05d9\u05d4\u05d9\u05d4 \u05d0\u05e8\u05d5\u05da \u05de\u05d0\u05d5\u05d3 \u05d1\u05d0\u05de\u05ea';
const MOMENT = '\u05e8\u05d2\u05e2 \u05e9\u05de\u05d5\u05e8';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(({ vid, title, moment }) => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      const prefs = { customNames480: {} };
      prefs.customNames480[vid] = title;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
      localStorage.setItem('vp-marks.v1', JSON.stringify({ [vid]: [{ t: 5, name: moment }] }));
    } catch (e) {}
  }, { vid: VID, title: TITLE, moment: MOMENT });
  await boot();
  // #controls carries the library card and stays hidden until a video is loaded, so load one the way a person does.
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + VID);
  await p.click('#loadBtn');
  await p.waitForFunction(() => !!document.querySelector('#frameBox iframe'), null, { timeout: 25000 }).catch((e) => { throw new Error('round13640-a-right-to-left-video-title-in-the-moments-library-chip-starts-where-a-reader-starts: the page never opened a frame for that video within its timeout - the state this guard measures below is inside that frame, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(1500);
  const problems = [];
  for (const W of [390, 320]) {
    await p.setViewportSize({ width: W, height: 720 });
    await p.waitForTimeout(350);
    const r = await p.evaluate((title) => {
      const card = document.getElementById('momLibList378');
      if (!card) return { err: 'no library card' };
      const chip = [...card.querySelectorAll('button.chip')].find((b) => (b.getAttribute('title') || '').includes(title) || (b.textContent || '').includes(title.slice(0, 6)));
      if (!chip) return { err: 'no library chip for the title' };
      const host = chip.getBoundingClientRect();
      const text = chip.textContent || '';
      // the title's own box: a child with its own direction that holds the title
      const kids = [...chip.querySelectorAll('span, bdi')];
      const tbox = kids.find((k) => (k.textContent || '') === title);
      const line = tbox ? tbox.parentElement : null;
      function charAt(el, i) {
        const tn = [...el.childNodes].find((n) => n.nodeType === 3);
        if (!tn) return null;
        const rg = document.createRange(); rg.setStart(tn, i); rg.setEnd(tn, i + 1);
        const g = rg.getBoundingClientRect();
        const b = el.getBoundingClientRect();
        // a character the box has clipped is not painted at all: its range rect comes back empty, so it is cut rather
        // than outside, and the two must not be confused
        const painted = g.width > 0.5 && g.height > 0.5;
        return { x: Math.round(g.left), r: Math.round(g.right), w: Math.round(g.width), cy: Math.round(g.top + g.height / 2), painted, inside: painted && g.left >= b.left - 1 && g.right <= b.right + 1 };
      }
      const first = tbox ? charAt(tbox, 0) : null;
      const last = tbox ? charAt(tbox, title.length - 1) : null;
      // on the tip the title has no box: it is one run inside the chip's own text, so measure it where it sits, or the
      // red says only "no box" and never carries the number that shows what a reader loses
      let tip = null;
      if (!tbox) {
        const tn = [...chip.childNodes].find((n) => n.nodeType === 3 && (n.nodeValue || '').includes(title));
        if (tn) {
          const i = tn.nodeValue.indexOf(title);
          const rg = document.createRange(); rg.setStart(tn, i); rg.setEnd(tn, i + 1);
          const g = rg.getBoundingClientRect();
          const rg2 = document.createRange(); rg2.setStart(tn, i + title.length - 1); rg2.setEnd(tn, i + title.length);
          const g2 = rg2.getBoundingClientRect();
          tip = { x: Math.round(g.left), r: Math.round(g.right), lastR: Math.round(g2.right),
            inside: g.left >= host.left - 1 && g.right <= host.right + 1 };
        }
      }
      // the first line as a set: every painted piece of it, and where each one sits
      const pieces = line ? [...line.children].map((c) => {
        const b = c.getBoundingClientRect();
        return { t: (c.textContent || '').slice(0, 14), x: Math.round(b.left), r: Math.round(b.right), cy: Math.round(b.top + b.height / 2), w: Math.round(b.width) };
      }) : [];
      return {
        hasBox: !!tbox, dir: tbox ? getComputedStyle(tbox).direction : getComputedStyle(chip).direction,
        display: tbox ? getComputedStyle(tbox).display : null,
        chipW: Math.round(host.width), chipL: Math.round(host.left), chipR: Math.round(host.right),
        boxW: tbox ? Math.round(tbox.getBoundingClientRect().width) : 0,
        first, last, tip, pieces, text, title: chip.getAttribute('title') || '',
      };
    }, TITLE);
    if (r.err) { problems.push(W + ' px: ' + r.err); continue; }
    if (!r.hasBox) problems.push(W + ' px: the video title has no box of its own in the chip' + (r.tip ? ', and its first character sits at x ' + r.tip.x + ' against a chip ending at ' + r.chipR + (r.tip.inside ? ' (inside)' : ' - outside') : ''));
    else {
      if (r.dir !== 'rtl') problems.push(W + ' px: the title\'s box lays it out ' + r.dir + ', not right to left');
      if (r.display === 'inline') problems.push(W + ' px: the title\'s box is inline, not a box of its own');
      if (r.first && !r.first.inside) problems.push(W + ' px: the title\'s first character is outside its box (' + JSON.stringify(r.first) + ' in ' + r.boxW + ' px)');
    }
    // the regression this fix could introduce: boxing the title must not push the time or the count off the first line
    if (!/\(\d+\)/.test(r.text)) problems.push(W + ' px: the chip lost the count it showed (' + JSON.stringify(r.text.slice(0, 40)) + ')');
    if (!r.text.includes('0:05')) problems.push(W + ' px: the chip lost the time it showed (' + JSON.stringify(r.text.slice(0, 40)) + ')');
    if (r.title.indexOf(TITLE) < 0) problems.push(W + ' px: the chip carries no title with the whole video title');
    const tcy = r.first ? r.first.cy : null;
    const offLine = r.pieces.filter((pc) => tcy !== null && Math.abs(pc.cy - tcy) > 6);
    if (r.pieces.length < 3) problems.push(W + ' px: the first line holds ' + r.pieces.length + ' piece(s), not the icon, the title, the time and the count');
    if (offLine.length) problems.push(W + ' px: ' + offLine.map((pc) => JSON.stringify(pc.t)).join(', ') + ' left the title\'s line');
    const outside = r.pieces.filter((pc) => pc.x < r.chipL - 1 || pc.r > r.chipR + 1);
    if (outside.length) problems.push(W + ' px: ' + outside.map((pc) => JSON.stringify(pc.t)).join(', ') + ' sits outside the chip');
    console.log(W + ' px: title box ' + (r.hasBox ? r.display + ' ' + r.dir + ' ' + r.boxW + ' px' : 'none') + ' in a ' + r.chipW + ' px chip, first char ' + (r.first ? (r.first.inside ? 'inside' : 'OUTSIDE') + ' at ' + r.first.x : (r.tip ? (r.tip.inside ? 'inside' : 'OUTSIDE') + ' at ' + r.tip.x : 'n/a')) + ', last ' + (r.last ? (r.last.inside ? 'inside' : 'cut (the end a reader does not start from)') : 'n/a') + ', first line ' + r.pieces.map((pc) => JSON.stringify(pc.t)).join(' + '));
  }
  await p.setViewportSize({ width: 390, height: 720 });
  if (problems.length) { console.error('FAIL - the moments library chip does not give a right-to-left video title its own box on the first line:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS a right-to-left video title in the moments library chip sits in its own box, right to left, starts where a reader starts, and keeps the video, the time and the count on its line.');
});
