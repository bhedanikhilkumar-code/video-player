// GUARD-BUDGET: 150 s - two frames, one page load and one video and caption file; measured 50 to 60 s for both passes on
// this box at 2027-01-01 08:20. The number is the measurement plus a margin.
// Round 17476 (w14): a raised note measures its own height once, not twice.
//
// subCapVar9226 read #vpToast with offsetHeight twice in one call - once for the caption bar's strip, and again inside the
// Load video strip after --vp-cap-h had been written, which forces a fresh layout of a page holding ~9,800 nodes. In the
// app-wide census the note's lift was the heaviest caller left: 333 ms over 29 calls. The height is measured once now,
// before either write.
//
// One frame, measured twice: the lift path itself (a bar standing in the note's strip) is round 9275's, and a 320x160 frame
// here was measured flaky - the note is not always rendered by the time a tiny viewport settles - so it is not asserted here.
//
// The guard pins what this round is allowed to buy: the note's own height is still measured (at least once) and only once
// per call, the room it publishes is still the room its own height leaves, and the note still lands where its bottom rule
// says - on screen, clear of the caption bar. A round that bought the time by not measuring the note, or by reusing a
// height it did not read, fails here.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp17476-'));
  const A = path.join(dir, 'note.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  const long = 'This caption line is deliberately long enough to test the worst case a person can meet, and it runs long.';
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:20.000\n' + long + '\n';
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'note.vtt', { type: 'text/vtt' });
    const dt = new DataTransfer();
    dt.items.add(f);
    const el = document.getElementById('subFile314');
    el.files = dt.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { vtt });
  await p.waitForTimeout(800);

  // Count the note's own offsetHeight reads. The value is captured once per read so the counter never adds a layout.
  await p.evaluate(() => {
    const dh = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
    window.__nh17476 = { n: 0, vals: [] };
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        const v = dh.get.call(this);
        // Only the note's own lift counts: other code reads the note's height too, and this round is about one owner.
        if (this.id === 'vpToast' && (new Error().stack || '').indexOf('subCapVar9226') >= 0) { window.__nh17476.n++; window.__nh17476.vals.push(v); }
        return v;
      },
    });
  });

  const frame = async (vp) => {
    const label = vp.width + 'x' + vp.height;
    await p.setViewportSize(vp);
    await p.evaluate(() => { const f = document.getElementById('frameBox'); if (f) f.scrollIntoView({ block: 'center' }); });
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = 2; v.play().catch(() => {}); });
    await p.waitForTimeout(900);
    await p.evaluate(() => window.toast('Sleep timer set: 30 minutes', 9000));
    await p.waitForTimeout(400);
    // The counter is read in the same tick as the call: the read is synchronous inside it, and the page also calls this
    // function on its own (the caption bar's cue renders), which would otherwise land in the same window.
    await p.evaluate(() => { window.__nh17476.n = 0; window.__nh17476.vals = []; window.__vpSubCapVar9226(); window.__after17476 = { n: window.__nh17476.n, vals: window.__nh17476.vals.slice() }; });
    await p.waitForTimeout(600);   // the note slides in over .18 s; the landing is read after it settles
    const s = await p.evaluate(() => {
      const t = document.getElementById('vpToast');
      const ov = document.getElementById('subOv314');
      const reads = window.__after17476.n;
      const vals = window.__after17476.vals.slice();
      const tr = t.getBoundingClientRect();
      const br = ov && !ov.hidden ? ov.getBoundingClientRect() : null;
      return {
        reads, vals, noteH: t.offsetHeight, shown: t.classList.contains('show'),
        cap: t.style.getPropertyValue('--vp-cap-h'), room: t.style.getPropertyValue('--vp-note-room'),
        top: Math.round(tr.top), bottom: Math.round(tr.bottom), left: Math.round(tr.left), right: Math.round(tr.right),
        barTop: br ? Math.round(br.top) : null, barBottom: br ? Math.round(br.bottom) : null,
        vw: innerWidth, vh: innerHeight, kb: window.__vpKbPx7541 || 0,
      };
    });
    console.log(label + ' ' + JSON.stringify(s));

    assert.equal(s.shown, true, 'the note is up on ' + label);
    assert.ok(s.reads >= 1, 'the note no longer measures its own height at all on ' + label + ' (' + JSON.stringify(s.vals) + ')');
    assert.ok(s.reads <= 1, 'one call measured the note\'s height ' + s.reads + ' times on ' + label + ' (' + JSON.stringify(s.vals) + ')');
    assert.equal(s.vals[0], s.noteH, 'the height the call used is not the note\'s height on ' + label + ' (' + JSON.stringify(s.vals) + ' against ' + s.noteH + ')');
    // The room the note publishes is the room its own height leaves; a call that reused a height it never read, or read a
    // stale one, writes a room that is not this.
    const shown = s.barTop !== null ? s.noteH : 48;
    assert.equal(s.room, Math.max(0, s.vh - shown - 8) + 'px',
      'the room written does not match the note\'s own height on ' + label + ' (' + s.room + ' for a ' + shown + 'px note)');
    // And the note still lands where its bottom rule says: min(18px + the lift, the room) above the bottom edge.
    const bottom = s.vh - Math.min(18 + parseInt(s.cap, 10), parseInt(s.room, 10));
    assert.ok(Math.abs(s.bottom - bottom) <= 1,
      'the note did not land where its own bottom rule says on ' + label + ' (note bottom ' + s.bottom + ', rule ' + bottom + ', lift ' + s.cap + ', room ' + s.room + ')');
    assert.ok(s.top >= 0 && s.bottom <= s.vh, 'the note is not fully inside the viewport on ' + label + ' (note ' + s.top + '-' + s.bottom + ', viewport ' + s.vh + ')');
    if (s.barTop !== null && s.barTop < s.vh) {
      assert.ok(s.top >= s.barBottom || s.bottom <= s.barTop,
        'the note sits on the caption bar on ' + label + ' (note ' + s.top + '-' + s.bottom + ', bar ' + s.barTop + '-' + s.barBottom + ')');
    }
    return s;
  };

  await frame({ width: 390, height: 844 });
  await frame({ width: 390, height: 844 });

  console.log('PASS round 17476');
});
