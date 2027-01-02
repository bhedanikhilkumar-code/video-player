#!/bin/sh
# Round 17400 (test-only): the duplicate-id guard seeds the shelf's own key shape.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=17400
GUARD="tests/round11955-the-queue-downloads-one-after-another.browser.cjs"
PREP="scripts/round-$N-dlq-stub-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
BASE_CHK=$(git rev-parse HEAD)
if git cat-file -e "$BASE_CHK:$GUARD" 2>/dev/null && git show "$BASE_CHK:$GUARD" | grep -q "info1"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
cat > "$GUARD" <<'GUARD_EOF_17400'
// Round 11955 (w2): "Items download one after another." - the card's own sentence, pinned.
//
// The card tells a person their queued links are downloaded one at a time. Measured today with the first start held for
// 2.5 s: the second start request arrived 2,598 ms after the first, so the sentence is true now. Nothing in the suite
// would notice if a future round let two rows run at once - the row would still say "Downloading" and the queue would
// still finish - so this pins the order rather than the outcome.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

test(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const started = [];
  let open = 0, maxOpen = 0;
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  /* Guard's own setup, measured 2026-01-01 05:31 IST: this route answered EVERY POST /tasks with {id:'t1'}, including the
     format lookup the queue runs first - so the card sat at "Looking up formats..." and the queue rows were never painted
     ("the first row says it is downloading: undefined"), while the one request it counted made the ordering assertion look
     satisfied. The lookup gets its own answer now; only a download request counts as a start. */
  await p.route(API + '/tasks/info1', (r) => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'One', formats: [{ id: 'mp4', label: 'mp4', ext: 'mp4' }] } })
  }));
  await p.route(API + '/tasks', async (r) => {
    const body = (r.request().postData() || '');
    if (/"type"\s*:\s*"info"/.test(body)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info1' }) });
    started.push(Date.now());
    open++; if (open > maxOpen) maxOpen = open;
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't' + started.length }) });
  });
  await p.route(API + '/tasks/t1', async (r) => {
    await new Promise((res) => setTimeout(res, 2500));
    open--;
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, file: '/files/t1', name: 'one.mp3' }) });
  });
  await p.route(API + '/tasks/t2', (r) => {
    open--;
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, file: '/files/t2', name: 'two.mp3' }) });
  });
  await boot();

  await p.locator('#dlUrl').fill('https://soundcloud.com/one\nhttps://soundcloud.com/two');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(1500);

  const mid = await p.evaluate(() => Array.from(document.querySelectorAll('#dlQ li')).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()));
  if (process.env.VP_SERIAL_REPORT) console.log('SERIAL mid=' + JSON.stringify(mid));
  assert.equal(started.length, 1, 'while the first row is running only one start has been asked for: ' + started.length);
  assert.match(mid[0], /Downloading/i, 'the first row says it is downloading: ' + JSON.stringify(mid[0]));
  assert.match(mid[1], /Waiting/i, 'and the second says it is waiting, not downloading: ' + JSON.stringify(mid[1]));

  await p.waitForTimeout(4000);
  const after = await p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '');
  if (process.env.VP_SERIAL_REPORT) console.log('SERIAL after=' + JSON.stringify(after) + ' starts=' + started.length + ' maxOpen=' + maxOpen);
  assert.equal(started.length, 2, 'the second row starts once the first is done: ' + started.length);
  assert.ok(started[1] - started[0] >= 2000, 'the second start waited for the first to finish: gap ' + (started[1] - started[0]) + ' ms');
  assert.equal(maxOpen, 1, 'never two rows in flight at once: max ' + maxOpen);

  console.log('PASS the queue downloads one item after another, as the card says');
});
GUARD_EOF_17400
if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-dlq-stub.py" "$BASE" "$GUARD" "$PREP" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-dlq-stub.py"
echo "base $BASE"
echo "files $GUARD $PREP"
echo "delete"
echo "patch /tmp/module-$N-dlq-stub.py"
