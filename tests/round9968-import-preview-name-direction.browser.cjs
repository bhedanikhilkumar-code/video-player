// Round 9968 (worker 17): the preview row an imported saved-frame archive draws before anything is written.
//
// The row's whole text is the name, a separator and the frame's size - "name · 640 × 360" - so round 9212's rule says the
// row stays LTR and no dir goes on it. That left the name laid out left to right inside the row, which is the other half
// of this lane's seam. The name now has its own <bdi dir="auto"> inside the row - round 9923's split, fourth site - so it
// lays out right to left and isolates from the separator and the size while the row's own direction is unchanged.
//
// The test asks by measurement: it finds the element inside the row whose text is exactly the name and reads the
// direction it computes, so a plain span holding the name fails it. The archive is built in the page the way round 496
// builds it - the magic, a big-endian header length, the manifest and the PNG - so the test needs no fixture on disk.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, pick, files }) => {
  const NAME = 'שיר ארוך בעברית';
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await pick(files.slice(0, 1));
  await p.locator('#lpGal285>summary').click();
  await p.locator('#frameArchive496>summary').click();

  const bytes = Buffer.from(await p.evaluate(async (NAME) => {
    const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 360;
    canvas.getContext('2d').fillStyle = '#164c72'; canvas.getContext('2d').fillRect(0, 0, 640, 360);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const png = new Uint8Array(await blob.arrayBuffer());
    const meta = new TextEncoder().encode(JSON.stringify({ version: 1, frames: [{ name: NAME, ts: 1, w: 640, h: 360, bytes: png.length }] }));
    const out = new Uint8Array(14 + meta.length + png.length);
    out.set(new TextEncoder().encode('VPFRAMES1\n'));
    new DataView(out.buffer).setUint32(10, meta.length, false);
    out.set(meta, 14); out.set(png, 14 + meta.length);
    return Array.from(out);
  }, NAME));
  await p.locator('#frameArchiveFile496').setInputFiles({ name: 'frames.vpframes', mimeType: 'application/octet-stream', buffer: bytes });
  await p.waitForFunction(() => document.querySelectorAll('#frameArchivePreview496 li').length === 1);

  const st = await p.evaluate((NAME) => {
    const el = document.querySelector('#frameArchivePreview496 li');
    if (!el) return { missing: true };
    const r = el.getBoundingClientRect();
    let name = null;
    for (const child of el.querySelectorAll('*')) {
      if (child.children.length) continue;
      if (child.textContent.trim() === NAME) { name = child; break; }
    }
    return {
      visible: !!(r.width && r.height),
      rowDir: getComputedStyle(el).direction,
      text: el.textContent.trim(),
      nameFound: !!name,
      nameTag: name ? name.tagName.toLowerCase() : null,
      nameDirection: name ? getComputedStyle(name).direction : null
    };
  }, NAME);

  assert.ok(!st.missing, 'the preview row is on the page');
  assert.ok(st.visible, 'the preview row is visible');
  assert.equal(st.rowDir, 'ltr', 'the row itself stays left to right, because it holds a name and a size');
  assert.ok(st.text.includes(NAME), 'the row still shows the name; it reads ' + JSON.stringify(st.text));
  assert.ok(/640 × 360/.test(st.text), 'and still shows the size; it reads ' + JSON.stringify(st.text));
  assert.ok(st.nameFound, 'an element inside the row holds the name and nothing else; the row reads ' + JSON.stringify(st.text));
  assert.equal(st.nameDirection, 'rtl', 'that element lays the name out right to left');
  assert.equal(st.nameTag, 'bdi', 'and it is the isolate the split added');

  console.log('PASS the name in the import preview row lays out right to left while the row stays left to right');
}).catch((e) => { console.error(e); process.exitCode = 1; });
