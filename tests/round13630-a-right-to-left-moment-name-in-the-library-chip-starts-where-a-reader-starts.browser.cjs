// Round 13630 (w17): a right-to-left moment name in the library chip starts where a reader starts.
const assert = require('node:assert/strict');
//
// Measured at b215328c, 390 and 320 px, with an 84-character Hebrew name as a video's only saved moment, the video loaded
// through the app's own link field so #controls is up: #momLibList378 painted one chip 290 px wide at 390 and 234 px at
// 320, and the name's first character sat at x 781 (390) and x 774 (320) - past the chip's right edge - with its last
// character inside. The chip lays the page's left-to-right direction over one run that holds the video, the time and the
// name, so the ellipsis falls on the right, which for a Hebrew name is the end a reader starts from.
const VID = 'M7lc1UVf-VE';
const RTL = '\u05e9\u05dc\u05d5\u05dd \u05e2\u05d5\u05dc\u05dd \u05d6\u05d4 \u05e9\u05dd \u05e4\u05e8\u05e7 \u05d0\u05e8\u05d5\u05da \u05de\u05d0\u05d5\u05d3 \u05e9\u05e6\u05e8\u05d9\u05da \u05dc\u05d7\u05ea\u05d5\u05da \u05db\u05d0\u05df \u05d5\u05e2\u05d5\u05d3 \u05de\u05dc\u05d9\u05dd \u05db\u05d3\u05d9 \u05e9\u05d4\u05e9\u05dd \u05d9\u05d4\u05d9\u05d4 \u05d0\u05e8\u05d5\u05da \u05de\u05d0\u05d5\u05d3 \u05d1\u05d0\u05de\u05ea';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(({ vid, name }) => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({}));
      localStorage.setItem('vp-marks.v1', JSON.stringify({ [vid]: [{ t: 5, name: name }] }));
    } catch (e) {}
  }, { vid: VID, name: RTL });
  await boot();
  // #controls carries the moments library card and is hidden until a video is loaded, so the guard loads one the way a
  // person does before it measures anything. Without this the card's chips lay out at 0x0 and every rect reads zero.
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + VID);
  await p.click('#loadBtn');
  await p.waitForFunction(() => !!document.querySelector('#frameBox iframe'), null, { timeout: 25000 }).catch((e) => { throw new Error('round13630-a-right-to-left-moment-name-in-the-library-chip-starts-where-a-reader-starts: the page never opened a frame for that video within its timeout - the state this guard measures below is inside that frame, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(1500);
  const problems = [];
  for (const W of [390, 320]) {
    await p.setViewportSize({ width: W, height: 720 });
    await p.waitForTimeout(300);
    const r = await p.evaluate((name) => {
      const card = document.getElementById('momLibList378');
      if (!card) return { err: 'no library card' };
      const chip = [...card.querySelectorAll('button.chip')].find((b) => (b.textContent || '').includes(name.slice(0, 6)) || (b.title || '').includes(name));
      if (!chip) return { err: 'no library chip for the name' };
      const nm = chip.querySelector('bdi');
      const box = (nm || chip).getBoundingClientRect();
      const host = chip.getBoundingClientRect();
      const text = chip.textContent || '';
      const at = text.indexOf(name);
      function charBox(i) {
        // With the fix the name has its own block; on the tip it is one run inside the chip's own text, so measure that
        // run where it sits. Either way the question is the same: is the character a reader starts from inside the box.
        const holder = nm || chip;
        const tn = [...holder.childNodes].find((n) => n.nodeType === 3);
        if (!tn) return null;
        const off = nm ? i : at + i;
        if (off < 0 || off >= tn.nodeValue.length) return null;
        const rg = document.createRange(); rg.setStart(tn, off); rg.setEnd(tn, off + 1);
        const g = rg.getBoundingClientRect();
        return { left: Math.round(g.left), right: Math.round(g.right), inside: g.left >= box.left - 1 && g.right <= box.right + 1 };
      }
      const nmStyle = nm ? getComputedStyle(nm) : null;
      return { hasBdi: !!nm, chipText: text, preview: text.slice(0, 40), title: chip.getAttribute('title') || '',
        dir: nmStyle ? nmStyle.direction : getComputedStyle(chip).direction, display: nmStyle ? nmStyle.display : null,
        chipW: Math.round(host.width), nmW: Math.round(box.width), first: charBox(0), last: charBox(name.length - 1) };
    }, RTL);
    if (r.err) { problems.push(W + ' px: ' + r.err); continue; }
    if (!r.hasBdi) problems.push(W + ' px: the name still shares the chip\'s line (no box of its own)');
    if (r.hasBdi && r.dir !== 'rtl') problems.push(W + ' px: the name\'s own box lays it out ' + r.dir + ', not right to left');
    if (r.hasBdi && r.display !== 'block') problems.push(W + ' px: the name\'s box is ' + r.display + ', not its own block');
    if (r.first && !r.first.inside) problems.push(W + ' px: the name\'s first character is outside its box (' + JSON.stringify(r.first) + ' in ' + r.nmW + ' px)');
    if (r.title.indexOf(RTL) < 0) problems.push(W + ' px: the chip carries no title with the whole name');
    if (!/\(1\)/.test(r.chipText)) problems.push(W + ' px: the chip lost the count it showed (' + JSON.stringify(r.preview) + ')');
    console.log(W + ' px: bdi ' + r.display + ' ' + r.dir + ', ' + r.nmW + ' px wide in a ' + r.chipW + ' px chip, first char ' + (r.first && r.first.inside ? 'inside' : 'OUTSIDE') + ', last ' + (r.last && r.last.inside ? 'inside' : 'cut') + ', title ' + (r.title ? 'set' : 'missing'));
  }
  await p.setViewportSize({ width: 390, height: 720 });
  if (problems.length) { console.error('FAIL - the library chip does not give a right-to-left name its own box:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS a right-to-left moment name in the library chip sits in its own box, right to left, and starts where a reader starts.');
});
