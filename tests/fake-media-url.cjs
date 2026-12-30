// A media URL the harness can actually serve.
//
// The harness blocks every request that is not on its own origin, so a direct media link cannot be played and
// anything that depends on a real source - saved-link progress, resume, per-file memory keyed by URL - has been
// untestable. This serves a local fixture at a made-up https URL, with byte ranges, because a media element that
// cannot seek is not a media element: without a 206 answer to the range request, setting currentTime does nothing and
// the app looks broken when the harness is.
//
// Usage:
//   const media = require('./fake-media-url.cjs');
//   await media.serve(p, 'https://media.example.test/clip.mp4', '/path/to/fixture.mp4');
// Call it once: Playwright routes belong to the page, not the document, so they survive a reload. (Measured - the
// earlier note here said the opposite and cost every test that trusted it an extra call.)
const fs = require('node:fs');

async function serve(page, url, filePath) {
  const body = fs.readFileSync(filePath);
  const origin = new URL(url).origin + '/**';
  await page.route(origin, (route) => {
    const range = route.request().headers()['range'];
    if (!range) {
      return route.fulfill({
        status: 200,
        contentType: 'video/mp4',
        body,
        headers: { 'Accept-Ranges': 'bytes', 'Content-Length': String(body.length) },
      });
    }
    const m = /bytes=(\d+)-(\d*)/.exec(range);
    const start = Number(m[1]);
    const end = m[2] ? Number(m[2]) : body.length - 1;
    const chunk = body.slice(start, end + 1);
    return route.fulfill({
      status: 206,
      contentType: 'video/mp4',
      body: chunk,
      headers: {
        'Accept-Ranges': 'bytes',
        'Content-Range': 'bytes ' + start + '-' + end + '/' + body.length,
        'Content-Length': String(chunk.length),
      },
    });
  });
}

module.exports = { serve };
