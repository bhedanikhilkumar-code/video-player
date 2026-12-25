// Round 12659 (w15): the caption variables are written where they are read, not on the root.
//
// subCapVar9226 published the caption bar's height and the note's room as --vp-cap-h and --vp-note-room on
// documentElement. A custom property inherits, so every write re-styled the whole tree - measured at 14,118 nodes, 72 ms
// for the write and the layout it forces, and one click that opens the player paid for thirteen such passes (612 ms).
// The only rules that read either variable are #vpToast's own bottom rules, so they are written on #vpToast itself and
// skipped when the value has not changed. This guard counts the writes and the descendants of the element that carries
// them; it never looks at a clock.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre, dur) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: dur || 600 }));

harness(async ({ p, c, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h', 600), favs: mkRows(500, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();

  const r = await p.evaluate(() => {
    const toast = document.getElementById('vpToast');
    const ov = document.getElementById('subOv314');
    if (!toast || !ov) return { missing: !toast ? 'vpToast' : 'subOv314' };
    const notes = document.getElementsByTagName('*').length;
    // A note built after the boot call has an empty inline style, which is the case the skip must not swallow: the first
    // call after it has to write, and the values have to reach the note's own bottom rules.
    toast.style.removeProperty('--vp-cap-h');
    toast.style.removeProperty('--vp-note-room');
    const writes = [];
    const sp = CSSStyleDeclaration.prototype.setProperty;
    CSSStyleDeclaration.prototype.setProperty = function (k, v) {
      if (k === '--vp-cap-h' || k === '--vp-note-room') {
        // Which element does this write land on? element.style is the same live object on every read, so identity answers it.
        const where = this === document.documentElement.style ? 'documentElement' : this === toast.style ? 'vpToast' : 'other';
        writes.push(where + ' ' + k + '=' + v);
      }
      return sp.call(this, k, v);
    };
    ov.hidden = true;
    window.__vpSubCapVar9226();
    const firstWrites = writes.slice();
    const inlineCap = toast.style.getPropertyValue('--vp-cap-h');
    const inlineRoom = toast.style.getPropertyValue('--vp-note-room');
    const resolved = getComputedStyle(toast).getPropertyValue('--vp-cap-h').trim();
    writes.length = 0;
    window.__vpSubCapVar9226();
    const secondWrites = writes.slice();
    CSSStyleDeclaration.prototype.setProperty = sp;
    const carrier = inlineCap ? toast : document.documentElement;
    return { notes, inlineCap, inlineRoom, resolved, firstWrites, secondWrites, carrierNodes: carrier.getElementsByTagName('*').length };
  });

  assert.ok(!r.missing, 'the page has no #' + r.missing + ' to measure');
  assert.ok(r.notes > 5000, 'the page drew only ' + r.notes + ' nodes, so the subtree this round bounds is not the big one');
  const onRoot = r.firstWrites.filter((w) => w.indexOf('documentElement ') === 0);
  const onNote = r.firstWrites.filter((w) => w.indexOf('vpToast ') === 0);
  assert.equal(onRoot.length, 0, 'the call still writes on documentElement (' + onRoot.join(', ') + '), which restyles every node in the tree');
  assert.equal(onNote.length, 2, 'the call did not write both caption variables on #vpToast: ' + JSON.stringify(r.firstWrites));
  assert.equal(r.inlineCap, '0px', 'the note carries --vp-cap-h=' + JSON.stringify(r.inlineCap) + ' with the caption bar hidden, which is a 0px lift');
  assert.ok(/^\d+px$/.test(r.inlineRoom), 'the note does not carry --vp-note-room: ' + JSON.stringify(r.inlineRoom));
  assert.ok(r.carrierNodes < 50, 'the element carrying the caption variable still has ' + r.carrierNodes + ' descendants, so a write to it invalidates that many nodes');
  assert.equal(r.secondWrites.length, 0, 'a call that changes nothing still wrote ' + r.secondWrites.join(', '));
  assert.equal(r.resolved, r.inlineCap, 'the note resolves --vp-cap-h to ' + r.resolved + ' but carries ' + r.inlineCap + ', so the value does not reach the rule that reads it');

  console.log('PASS round12659: both caption variables land on #vpToast (' + r.carrierNodes + ' descendants against ' + r.notes + ' nodes on the page), the note resolves the value its rule reads, and a repeated call writes nothing');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
