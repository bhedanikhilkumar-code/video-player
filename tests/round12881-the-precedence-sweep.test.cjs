// Round 12881 (worker 5, the precedence sweep): one runner, four guards, one per site.
//
// The four sites share one expression - `x.title || titleFor(x.id)`, which reads a stored title ahead of the lookup that knows
// the person's rename. A shared cause is exactly the trap: asserting once and claiming four lets the site that reads a
// different field pass on its neighbour's green. So each site has its own file here, and this runner fails if any one of them
// fails. A site that could not be made red on the base came out of the round and says so in the commit body instead.
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const files = [
  'round12881-a-smart-collections-preview-names-the-video.browser.cjs',
  'round12881-b-smart-collections-finds-the-video-by-its-own-name.browser.cjs',
  'round12881-c-the-favourites-let-go-list-names-the-video.browser.cjs',
  'round12881-d-the-history-by-date-card-names-the-video.browser.cjs',
];
let failed = 0;
for (const f of files) {
  const full = path.join(__dirname, f);
  try {
    const out = execFileSync(process.execPath, [full], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 180000 });
    process.stdout.write(out);
  } catch (e) {
    failed++;
    process.stdout.write(String((e.stdout || '')) + String((e.stderr || '')));
    console.error('FAIL ' + f);
  }
}
if (failed) { console.error('FAIL ' + failed + ' of ' + files.length + ' precedence guards'); process.exit(1); }
console.log('ok: all ' + files.length + ' precedence guards pass');
