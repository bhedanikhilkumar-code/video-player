// Is the deployed site serving the stripped artifact? Run with: node scripts/check-live-strip.mjs [origin]
//
// The build strips comments and indentation into dist/ (round 9166), but the site is served by Cloudflare Pages, whose
// build command and output directory live in the Cloudflare dashboard rather than in this repository. So "the payload is
// 22% smaller" is only true of the site if the site is serving dist. This asks the site itself: it fetches the live
// index.html and every app-*.js it names, reports their bytes, and counts the round comments a stripped copy cannot
// carry. Exit 0 when the site is stripped, 1 when it is not, 2 when it cannot tell.
const origin = (process.argv[2] || 'https://vp-player.pages.dev').replace(/\/$/, '');

const get = async (path) => {
  const res = await fetch(origin + path, { headers: { 'accept-encoding': 'gzip, br' } });
  if (!res.ok) throw new Error(path + ' answered ' + res.status);
  const buf = Buffer.from(await res.arrayBuffer());
  // fetch() decodes the response, so these are decoded bytes: the wire carries about a fifth of this once brotli is on.
  return { bytesDecoded: buf.length, encoding: res.headers.get('content-encoding') || 'identity', text: buf.toString('utf8') };
};

(async () => {
  const index = await get('/');
  const scripts = [...index.text.matchAll(/<script[^>]*\ssrc\s*=\s*["']([^"']+)["']/gi)]
    .map(m => m[1].trim())
    .filter(src => /^\/?app-[^/]+\.js$/.test(src))
    .map(src => (src.startsWith('/') ? src : '/' + src));
  const files = [];
  for (const src of scripts) {
    const body = await get(src);
    files.push({ path: src, bytesDecoded: body.bytesDecoded, encoding: body.encoding, roundComments: (body.text.match(/Round \d{3,4}/g) || []).length });
  }
  const indexRounds = (index.text.match(/Round \d{3,4}/g) || []).length;
  const total = index.bytesDecoded + files.reduce((a, f) => a + f.bytesDecoded, 0);
  // A stripped copy is not comment-free: a comment inside a string is content the app ships on purpose (CSS injected
  // through JS), so a handful survive. The unstripped files carry thousands; these thresholds are two orders below that.
  const stripped = indexRounds <= 5 && files.every(f => f.roundComments <= 40);
  const verdict = stripped ? 'STRIPPED' : 'NOT STRIPPED - the site is serving the repository files';
  console.log(JSON.stringify({ origin, verdict, totalBytes: total, index: { bytesDecoded: index.bytesDecoded, encoding: index.encoding, roundComments: indexRounds }, scripts: files }, null, 1));
  console.log(origin + ': ' + verdict + ' (' + total + ' decoded bytes for the page and its scripts)');
  process.exit(stripped ? 0 : 1);
})().catch(e => { console.error('check-live-strip: cannot tell - ' + e.message); process.exitCode = 2; });
