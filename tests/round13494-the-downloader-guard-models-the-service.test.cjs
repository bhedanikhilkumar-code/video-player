// Round 13494 (w19), from main: the downloader is the one surface that talks to a service we do not control, and it had no
// guard at all - the harness serves static files, so every browser probe of this panel was silent. This guard models the
// contract from the module's own call sites and drives the module's own functions in a Node vm: no browser, no network,
// and nothing that reaches vp-downloader.onrender.com.
//
// The contract it models, with the call site that requires it (app-2):
//   POST {API}/tasks  {type:"info", url}            -> {id}          infoBtn handler: runTask({type:"info", url:u})
//   POST {API}/tasks  {type:"video"|"mp3"|...}      -> {id}          the four download buttons
//   GET  {API}/tasks/{id} -> {status, progress, result, file, title, error}   the poll loop, every 1.5 s
//   GET  {API}/files/...                            -> the bytes     lastFile = API + s.file
//   GET  {API}/sites, /health                                        warm-up and the site list
//
// Three assertions, and each fails if the stub is wrong rather than if a row merely appeared:
//   1. the info round trip returns the stub's own title to the caller that renders it
//   2. a failed row carries the error class AND its Retry chip - a row that differs only in wording is the regression a
//      wording-only check misses
//   3. the restored-queue sentence names the count, in the plural form the module uses
//   4. a task that answers "running" for ever is given up on after the module's own poll budget, and the loop stops asking
//   6. a lookup that runs out of polls says the link could not be read, and a download says the download did not
//      finish - the sentence follows the work
//   5. a stalled download says the stalled sentence - one string, in the single download and in the queue row - and does
//      not blame the connection for a server that answered every poll
//   5. a stalled download says the stalled sentence - one string, in the single download and in the queue row - and does
//      not blame the connection for a server that answered every poll
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
// Round 9351/13118 (w19): the page is read through the shared helper, not by hand - a test that reads index.html directly
// measures a page with no script in it once the app's script lives in its own file. namedScripts is the helper's own way
// of asking which files the page loads, which is all this guard needs from it.
const pageSource = require('./page-source.cjs');
const bundleName = pageSource.namedScripts(root).filter((f) => /^app-2\.[0-9a-f]+\.js$/.test(f))[0];
assert.ok(bundleName, 'index.html names no app-2 bundle');
const src = fs.readFileSync(path.join(root, bundleName), 'utf8');

// Round 14017 (downloader): the signature is read from the module instead of being written out here. A guard that names
// "function runTask(body, onProg, onWake, onPost) {" goes red the moment a round adds an argument - which is what happened to
// this one when the download record needed a start hook - and a red that means "the code changed shape on purpose" hides the red
// that means "the function is gone". The shape is what is checked: runTask exists, and the slices below still find their end
// markers inside it.
const RUN_TASK = (src.match(/  function runTask\(([^)]*)\) \{/) || [])[0];
assert.ok(RUN_TASK, 'the module no longer carries a runTask(...) signature');

function slice(from, to) {
  const a = src.indexOf(from);
  assert.ok(a >= 0, 'the module no longer carries ' + from);
  const b = src.indexOf(to, a);
  assert.ok(b > a, 'the slice from ' + from + ' has no end marker ' + to);
  return src.slice(a, b);
}

// The ERR map is an object literal, so its end is found by matching braces rather than by a marker a nested object could
// also match.
function sliceBlock(from) {
  const a = src.indexOf(from);
  assert.ok(a >= 0, 'the module no longer carries ' + from);
  let depth = 0;
  for (let i = a; i < src.length; i++) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}') { depth -= 1; if (depth === 0) return src.slice(a, i + 1); }
  }
  throw new Error('the block from ' + from + ' never closes');
}

// ---- the fake DOM: only what the sliced functions touch, and every other member throws with its own name so the next
// person reads what is missing instead of a stack inside the slice.
function el(tag) {
  const node = {
    tagName: String(tag || 'div').toUpperCase(), children: [], className: '', textContent: '', innerHTML: '',
    hidden: false, tabIndex: 0, style: {}, attrs: {}, listeners: {},
    appendChild(c) {
      // A DocumentFragment's children move into the element that receives it, which is how qRender hands its rows over.
      if (c && c.tagName === 'FRAGMENT') { for (const k of c.children) this.children.push(k); c.children = []; return c; }
      this.children.push(c); return c;
    },
    append(c) { this.children.push(c); return c; },
    addEventListener(k, fn) { (this.listeners[k] = this.listeners[k] || []).push(fn); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    removeAttribute(k) { delete this.attrs[k]; },
    remove() {}, focus() {}, closest() { return null; },
    getBoundingClientRect() { return { width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 }; },
    createTextNode(t) { return { nodeType: 3, textContent: String(t) }; },
    querySelector() { return null; }, querySelectorAll() { return []; },
  };
  node.classList = {
    add(c) { node.className = (node.className + ' ' + c).trim(); },
    remove(c) { node.className = node.className.split(' ').filter(x => x && x !== c).join(' '); },
    contains(c) { return node.className.split(' ').includes(c); },
    toggle(c, on) { on ? this.add(c) : this.remove(c); },
  };
  return node;
}

function findAll(node, pred, out = []) {
  for (const c of node.children) { if (pred(c)) out.push(c); findAll(c, pred, out); }
  return out;
}

const elements = new Map();
const getEl = (id) => {
  if (!elements.has(id)) elements.set(id, Object.assign(el('div'), { id }));
  return elements.get(id);
};

// ---- the stub: every answer comes from here, so a wrong model shows up as a wrong assertion rather than as a passing test.
const calls = [];
const stub = {
  posts: [], polls: 0, stuckPolls: 0,
  handle(method, p, body) {
    calls.push(method + ' ' + p);
    if (method === 'POST' && /\/tasks$/.test(p)) {
      stub.posts.push(body);
      const id = body && body.type === 'info' ? 'job-info' : body && body.type === 'audio' ? 'job-stuck' : 'job-video';
      return { id };
    }
    if (method === 'GET' && /\/tasks\/job-info$/.test(p)) {
      return { status: 'done', result: { title: 'Stub Clip', site: 'vimeo.com', duration: 42,
        formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } };
    }
    if (method === 'GET' && /\/tasks\/job-stuck$/.test(p)) {
      stub.stuckPolls += 1;
      return { status: 'running', progress: 0.1 };
    }
    if (method === 'GET' && /\/tasks\/job-video$/.test(p)) {
      stub.polls += 1;
      return stub.polls < 2 ? { status: 'running', progress: 0.5 } : { status: 'done', file: '/files/stub.mp4', title: 'Stub Clip' };
    }
    return [];
  },
};

const T = (x) => x;
const env = {
  console, Promise, Error, JSON, Date, Math, String, Number, Object, Array, RegExp, Set, Map, isNaN, parseInt, parseFloat,
  document: {
    body: el('body'),
    createElement: (tag) => el(tag),
    createDocumentFragment: () => el('fragment'),
    getElementById: (id) => getEl(id),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    visibilityState: 'visible',
    documentElement: el('html'),
  },
  window: {},
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  navigator: { userAgent: 'node' },
  location: { href: 'http://localhost/', origin: 'http://localhost' },
  T,
  // The module's own api() is replaced by the stub: it is the seam under the functions this guard drives, and stubbing it
  // is what keeps the test off the network. The call sites that use it are asserted through stub.posts.
  api: (p, opts) => Promise.resolve(stub.handle((opts && opts.method) || 'GET', p, opts && opts.body ? JSON.parse(opts.body) : null)),
  setTimeout: (fn) => setImmediate(fn),
  clearTimeout() {},
  URL,
  fetch: () => Promise.reject(new Error('the downloader guard never fetches')),
  AbortController: class { constructor() { this.signal = {}; } abort() {} },
};

(async () => {
// ---- 1. the info round trip: runTask posts {type:"info", url} and hands back the stub's own result.
{
  const code = slice(RUN_TASK, '\n  // Round 7623');
  vm.runInNewContext(code + '\nthis.__runTask = runTask;', env);
  const result = await new Promise((resolve, reject) => {
    env.__runTask({ type: 'info', url: 'https://vimeo.com/123456789' }, null, null, null).then(resolve, reject);
    setImmediate(() => setImmediate(() => setImmediate(() => {})));
  }).catch(e => { throw new Error('runTask rejected against the stub: ' + JSON.stringify(e)); });
  assert.equal(result.result && result.result.title, 'Stub Clip',
    'the info round trip hands back the stub title to the caller that renders it: ' + JSON.stringify(result));
  assert.deepEqual(stub.posts[0], { type: 'info', url: 'https://vimeo.com/123456789' },
    'the start request carries the type and url the info handler builds: ' + JSON.stringify(stub.posts[0]));
  assert.ok(calls.includes('GET /tasks/job-info'), 'the poll loop asked for the id the start request returned: ' + JSON.stringify(calls));
  console.log('PASS the info round trip posts its type and url, polls the returned id, and hands back the result');
}

// ---- 2. a failed row carries the error class and its Retry chip, not only a sentence.
{
  const code = slice('  function qRender() {', '\n  function qSave922(');
  const qEl = getEl('dlQ'); qEl.children = [];
  Object.assign(env, { qEl, qWrap: getEl('dlQWrap'), Q: [], qRun: false, T,
    CODEC_LABEL: {}, dlPct11950: (p) => Math.round((p || 0) * 100) + '%', hostOf: (u) => String(u || ''),
    qSr: () => {}, qSrWith: () => {}, qSrRemoved: () => {}, queueLine9061: () => {}, queueResult9061: () => {},
    qNext: () => false, saveAgePaint8878: () => {}, saveQueued8878: () => {}, qClearFinRender: () => {},
    qCopyRender: () => {}, qRetryRender: () => {}, qTxtRender: () => {}, qSave922: () => {} });
  vm.runInNewContext(code + '\nthis.__qRender = qRender;', env);
  env.Q.push({ id: 1, title: 'Stub Clip', body: { kind: 'video', url: 'https://vimeo.com/1' }, status: 'error', err: 'Could not get a video from this link.' });
  env.Q.push({ id: 2, title: 'Stub Clip', body: { kind: 'video', url: 'https://vimeo.com/2' }, status: 'done', file: '/files/x.mp4' });
  env.__qRender();
  const rows = getEl('dlQ').children;
  assert.equal(rows.length, 2, 'one row per queued item: ' + rows.length);
  const failed = rows[0], done = rows[1];
  const errSpans = findAll(failed, (n) => String(n.className).split(' ').includes('err'));
  assert.equal(errSpans.length, 1, 'the failed row marks its state with the err class, not only its words');
  const retry = findAll(failed, (n) => n.getAttribute && n.getAttribute('data-qkind') === 'retry');
  assert.equal(retry.length, 1, 'the failed row carries its Retry chip');
  assert.equal(findAll(done, (n) => String(n.className).split(' ').includes('err')).length, 0,
    'a finished row is not marked as failed');
  console.log('PASS a failed row carries the err class and its Retry chip, and a finished row carries neither');
}

// ---- 3. the restored queue says how many came back, in the plural form the module uses.
{
  const code = slice('var dlRelang = function () {', '\n  (window.__relang = window.__relang || []).push(dlRelang)');
  const statusEl = getEl('dlStatus'); statusEl.textContent = '';
  const box = getEl('dlBox'); box.hidden = true;
  Object.assign(env, { statusEl, box, errEl: getEl('dlError'), retryBtn: el('button'), copyBtn: el('button'),
    busy: false, lastErrMsg: '', qRun: false, DEF_DL_STATUS: 'Paste a link to start.', qCameBack922: 2,
    itemsPaint: () => {}, sitesPaint: () => {}, histRender: () => {}, codecPaint: () => {}, fmtBuild10400: () => {},
    subsPaint11952: () => {}, qRender: () => {}, Q: [], T });
  vm.runInNewContext(code + '\nthis.__dlRelang = dlRelang;', env);
  env.__dlRelang();
  assert.equal(statusEl.textContent, '2 queued downloads came back and are waiting. Tap Start downloads.',
    'the restored queue names its count: ' + JSON.stringify(statusEl.textContent));
  env.qCameBack922 = 1;
  env.__dlRelang();
  assert.equal(statusEl.textContent, '1 queued download came back and is waiting. Tap Start downloads.',
    'and the single form for one: ' + JSON.stringify(statusEl.textContent));
  console.log('PASS the restored queue says how many came back, in both forms');
}

// ---- 4. a task that answers "running" forever: the queue row is given up on, not waited on for ever.
// Main's case, and the one a person actually meets: the free server goes to sleep on Render and the poll never stops
// answering. The module's own budget is 900 polls; with setTimeout replaced by setImmediate that budget runs in
// milliseconds, so this costs nothing and proves the loop ends instead of hanging the row.
{
  const code = slice(RUN_TASK, '\n  // Round 7623');
  vm.runInNewContext(code + '\nthis.__runTask4 = runTask;', env);
  const progress = [];
  const rejection = await env.__runTask4({ type: 'audio', url: 'https://vimeo.com/stuck' }, (p) => progress.push(p), null, null)
    .then((r) => ({ resolved: r }), (e) => ({ rejected: e }));
  assert.ok(rejection.rejected, 'a task that never completes is given up on rather than resolving: ' + JSON.stringify(rejection));
  assert.equal(rejection.rejected.code, 'stalled',
    'and the give-up says the download stalled rather than blaming the connection: ' + JSON.stringify(rejection.rejected));
  assert.ok(stub.stuckPolls > 1 && stub.stuckPolls <= 901,
    'it asked a bounded number of times before giving up, so the row cannot sit there for ever: ' + stub.stuckPolls);
  const after = stub.stuckPolls;
  await new Promise((r) => setImmediate(r));
  assert.equal(stub.stuckPolls, after, 'and it stops asking once it has given up: ' + stub.stuckPolls);
  assert.ok(progress.length >= 1 && progress.every((p) => p === 0.1),
    'the caller saw the progress the stub reported before the give-up: ' + JSON.stringify(progress.slice(0, 3)));
  console.log('PASS a task that never completes is given up on after a bounded number of polls, and the loop stops asking');
  console.log('PASS the give-up carries the stalled code, and the loop stops asking');
}

// ---- 5. the words a person reads when a download stalls: one sentence, the same in the single download and the queue row.
// A message that is wrong about the cause is worse than a message that does not name it: the old one told the person to
// check a connection that was never the problem, after a server that had answered every poll for twenty-two minutes.
{
  const errSrc = sliceBlock('  var ERR = {');
  vm.runInNewContext(errSrc + '\nthis.__ERR = ERR;', env);
  const sentence = 'This download did not finish. Tap Retry, or try again in a minute.';
  assert.equal(env.__ERR.stalled, sentence,
    'the give-up has its own sentence, and it does not blame the connection: ' + JSON.stringify(env.__ERR.stalled));

  // the single download: fail() is what the download buttons call, and it shows ERR[code].
  const failSrc = slice('  function fail(e', '\n\n  infoBtn.addEventListener("click"');
  let shown = null;
  Object.assign(env, { ERR: env.__ERR, showErr: (m) => { shown = m; }, setBusy: () => {}, retryFn: null, rateHold14585: null,
    statusEl: getEl('dlStatus'), bar: el('div'), copyBtn: el('button'), retryBtn: el('button'), lastRaw: '' });
  // Round 14669 (w22): fail() clears the Retry hold round 14585 gave it, and the hold is a module-scope var, not an argument
  // - so the slice needs the name the module declares. The declaration is checked here rather than assumed, because the
  // failure that matters is a fail() that clears a name nothing declares.
  assert.match(src, /var rateHold14585 = null;/, 'the module still declares the Retry hold that fail() clears');
  vm.runInNewContext(failSrc + '\nthis.__fail = fail;', env);
  env.__fail({ code: 'stalled' });
  assert.equal(shown, sentence, 'a stalled single download says the stalled sentence: ' + JSON.stringify(shown));

  // the queue row: qRender shows it.err, and the queue's catch sets it from the same ERR map.
  const code = slice('  function qRender() {', '\n  function qSave922(');
  const qEl = getEl('dlQ'); qEl.children = [];
  Object.assign(env, { qEl, qWrap: getEl('dlQWrap'), Q: [], qRun: false, T,
    CODEC_LABEL: {}, dlPct11950: (p) => Math.round((p || 0) * 100) + '%', hostOf: (u) => String(u || ''),
    qSr: () => {}, qSrWith: () => {}, qSrRemoved: () => {}, queueLine9061: () => {}, queueResult9061: () => {},
    qNext: () => false, saveAgePaint8878: () => {}, saveQueued8878: () => {}, qClearFinRender: () => {},
    qCopyRender: () => {}, qRetryRender: () => {}, qTxtRender: () => {}, qSave922: () => {} });
  vm.runInNewContext(code + '\nthis.__qRender5 = qRender;', env);
  env.Q.push({ id: 1, title: 'Stub Clip', body: { kind: 'video', url: 'https://vimeo.com/1' },
    status: 'error', err: env.__ERR.stalled });
  env.__qRender5();
  const failed = getEl('dlQ').children[0];
  const errSpans = findAll(failed, (n) => String(n.className).split(' ').includes('err'));
  assert.equal(errSpans.length, 1, 'the stalled row is still marked as failed');
  assert.equal(errSpans[0].textContent, sentence,
    'and the row says the stalled sentence, the same string the single download says: ' + JSON.stringify(errSpans[0].textContent));
  const retry = findAll(failed, (n) => n.getAttribute && n.getAttribute('data-qkind') === 'retry');
  assert.equal(retry.length, 1, 'a stalled row still offers Retry');
  console.log('PASS a stalled download says the stalled sentence, the same string in the single download and in the queue row');
}

// ---- 6. the sentence follows the work: a lookup that ran out of time did not have a download to finish.
{
  const errSrc = sliceBlock('  var ERR = {');
  vm.runInNewContext(errSrc + '\nthis.__ERR6 = ERR;', env);
  const lookup = 'The link could not be read. Try again in a minute.';
  const download = 'This download did not finish. Tap Retry, or try again in a minute.';
  assert.equal(env.__ERR6.stalled_info, lookup,
    'the lookup has its own sentence: ' + JSON.stringify(env.__ERR6.stalled_info));
  assert.notEqual(env.__ERR6.stalled_info, env.__ERR6.stalled, 'the lookup and the download do not share one sentence');

  const failSrc = slice('  function fail(e', '\n\n  infoBtn.addEventListener("click"');
  let shown = null;
  Object.assign(env, { ERR: env.__ERR6, showErr: (m) => { shown = m; }, setBusy: () => {}, retryFn: null, rateHold14585: null,
    statusEl: getEl('dlStatus'), bar: el('div'), copyBtn: el('button'), retryBtn: el('button'), lastRaw: '' });
  vm.runInNewContext(failSrc + '\nthis.__fail6 = fail;', env);
  env.__fail6({ code: 'stalled' }, 'info');
  assert.equal(shown, lookup,
    'a lookup that runs out of polls says the link could not be read, not that a download did not finish: ' + JSON.stringify(shown));
  env.__fail6({ code: 'stalled' });
  assert.equal(shown, download, 'a download that runs out of polls still says the download did not finish: ' + JSON.stringify(shown));
  console.log('PASS a lookup that runs out of polls says the link could not be read, and a download still says the download did not finish');
}

console.log('the downloader guard models the service from the module\'s own call sites, with no browser and no network');
})().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
