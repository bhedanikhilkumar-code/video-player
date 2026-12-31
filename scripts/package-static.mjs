import { mkdir, readFile, writeFile, copyFile, rm, access, rename, stat, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) throw new Error('Use a stable semantic version');
// Before anything is removed or written: the strip needs acorn, and a lane should read one sentence about `npm install`
// rather than a half-written dist and a stack trace pointing at the stripper.
const { stripJs, stripHtml, sourceMap, checkParser } = await import('./strip-script.mjs');
checkParser();
// Round 11108, from main through w11: this build used to `rm -rf dist` and then write into it file by file. Seven
// guards build when dist/ is absent and the guard stage runs up to 24 at once, so the first landing after a clean tree
// had several of them writing into the same directory: one build's page was read against another build's language
// packs, and 9692 reported five keys that would reach a reader as English - a missing translation that was not missing.
// The build now writes into .dist-build-<pid>/ and publishes by rename under a lock, so a reader sees either no dist or
// a complete one, and a second builder waits for the first instead of writing over it. A build that finds a fresh
// artifact of the same inputs does nothing and says `reused`.
const finalDist = path.join(root, 'dist');
const tmpRoot = path.join(root, '.dist-build-' + process.pid);
const out = path.join(tmpRoot, 'video-player');
const BUILD_LOCK = path.join(root, '.dist-lock');

// A directory is the lock: mkdir either creates it or fails with EEXIST, which is atomic on every filesystem this
// builds on. A build killed with SIGKILL leaves the directory behind, so a lock older than three minutes is taken as
// dead and removed - the alternative is a tree nobody can build again until someone notices by hand.
async function acquireBuildLock() {
  const started = Date.now();
  for (;;) {
    try { await mkdir(BUILD_LOCK); break; }
    catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let age = 0;
      try { age = Date.now() - (await stat(BUILD_LOCK)).mtimeMs; } catch (gone) { age = 0; }
      if (age > 180000) { await rm(BUILD_LOCK, {recursive: true, force: true}); continue; }
      if (Date.now() - started > 180000) {
        throw new Error('another build held .dist-lock for three minutes, so this one did not start: ' +
                        'remove the directory if no build is running');
      }
      await new Promise((r) => setTimeout(r, 120));
    }
  }
  process.on('exit', () => { try { rmSync(BUILD_LOCK, {recursive: true, force: true}); } catch (e) {} });
}

// What the artifact is made of, so "is there already a build of this?" is answered by content and not by a clock. The
// commit is in it because BUILD-INFO.json records it, and this script is in it because a change here changes the output
// of the same inputs.
async function inputKey() {
  const h = createHash('sha256');
  h.update(execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim());
  const parts = [...new Set([...required, ...appScripts, 'package.json', 'PACKAGING.md',
                             'scripts/strip-script.mjs', 'scripts/package-static.mjs'])];
  for (const rel of parts) {
    h.update('\u0000' + rel + '\u0000');
    try { h.update(await readFile(path.join(root, rel))); } catch (missing) { h.update('absent'); }
  }
  return h.digest('hex');
}

// Round 16096 (w19): the reuse test read BUILD-INFO and believed it. A stray file in the artifact - a probe, a file from a
// build of another tree, half a copy - left the key matching, so the build was reused, the stray stayed, and
// scripts/ci-static.test.cjs then refused the artifact for carrying a file no allowlist names. Every round that touches a
// shipped file stalled on a tree that was clean in git. A reused build is now only reused when the artifact is exactly the
// file list BUILD-INFO declares, and a build that does not match is rebuilt, which replaces dist/ wholesale.
async function artifactListing(dir) {
  const out = [];
  async function walk(here, prefix) {
    for (const entry of await readdir(here, {withFileTypes: true})) {
      const rel = prefix ? prefix + '/' + entry.name : entry.name;
      if (entry.isDirectory()) await walk(path.join(here, entry.name), rel);
      else out.push(rel);
    }
  }
  await walk(dir, '');
  return out.sort();
}

async function freshBuildExists(key) {
  const dir = path.join(finalDist, 'video-player');
  if (!existsSync(path.join(dir, 'index.html'))) return false;
  try {
    const info = JSON.parse(await readFile(path.join(dir, 'BUILD-INFO.json'), 'utf8'));
    if (info.inputKey !== key) return false;
    const declared = [...(info.files || []), ...(info.maps || []), 'BUILD-INFO.json', 'README.md', 'package.json'].sort();
    const found = await artifactListing(dir);
    return declared.length === found.length && declared.every((f, i) => f === found[i]);
  } catch (e) { return false; }
}

// Two renames, so the published path is never a half-written tree: the old artifact is moved aside, the new one takes
// its place, and only then is the old one removed. A reader between the two renames finds dist/ absent, which is the
// case the guards already handle by waiting for the lock rather than starting a build of their own.
async function publishBuild() {
  const old = path.join(root, '.dist-old-' + process.pid);
  await rm(old, {recursive: true, force: true});
  try { await rename(finalDist, old); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  await rename(tmpRoot, finalDist);
  await rm(old, {recursive: true, force: true});
}
// Round 9168: index.html names an image from a meta tag, and a crawler fetches it for a shared link's preview - a
// visitor never does. It is a required file like the icons are, so the artifact a static host publishes carries every
// local path the page advertises. The test beside this build (round9168-the-artifact-carries-every-reference) fails if
// any reference in the page, the manifest, the worker or the app scripts has no file behind it.
const required = ['index.html', 'sw.js', 'manifest.webmanifest', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'assets/4-screenshot-desktop.png'];
const included = [...required];
// Round 9156: round 9353 moved the app's script into content-hashed app-*.js files that the page
// names, so the package must ship every one of them. They are read from index.html rather than
// listed here, because the names change with every build.
const home = await readFile(path.join(root, 'index.html'), 'utf8');
const appScripts = [...home.matchAll(/<script\b[^>]*\ssrc\s*=\s*["']([^"']+)["']/gi)]
  .map(m => m[1].trim().replace(/^\.\//, ''))
  .filter(src => /^\/?app-[^/]+\.js$/.test(src))
  .map(src => src.replace(/^\//, ''));
if (!appScripts.length) throw new Error('index.html names no app-*.js file, so the package would ship a page that cannot run');
for (const file of appScripts) await access(path.join(root, file));
const key = await inputKey();
await acquireBuildLock();
if (await freshBuildExists(key)) {
  console.log(JSON.stringify({reused: true, out: path.join(finalDist, 'video-player'), inputKey: key}, null, 2));
  process.exit(0);
}
await rm(tmpRoot, {recursive: true, force: true});
await mkdir(out, {recursive: true});
included.push(...appScripts);
for (const file of ['_headers', '_redirects']) {
  try { await access(path.join(root, file)); included.push(file); } catch {}
}
// Exact allowlist: no recursive repository copy, server, tests, tokens or history.
for (const file of included) {
  await mkdir(path.dirname(path.join(out, file)), {recursive: true});
  await copyFile(path.join(root, file), path.join(out, file));
}
// Round 9166: the artifact loses what only a reader of the repository needs. Comments and indentation are 672 KB of
// the 3.0 MB payload - 22%, measured on these files - and no browser uses a byte of them. The repository keeps every
// comment; the shipped copy does not. A file whose line numbers can shift carries a source map beside it, so a stack
// trace from a user's browser still lands on the line a person would open here. index.html keeps its line numbers by
// construction (its blocks are stripped in place), so it needs no map.
const stripped = [];
for (const file of included) {
  const full = path.join(out, file);
  const text = await readFile(full, 'utf8');
  if (file.endsWith('.js')) {
    const result = stripJs(text, file);
    const code = result.code + '//# sourceMappingURL=' + file + '.map\n';
    const last = result.lineMap.length ? result.lineMap[result.lineMap.length - 1] : 0;
    await writeFile(full, code);
    await writeFile(full + '.map', sourceMap(file, file, result.lineMap.concat([last])));
    stripped.push({file, bytesIn: Buffer.byteLength(text), bytesOut: Buffer.byteLength(code), map: file + '.map'});
  } else if (file.endsWith('.html')) {
    const result = stripHtml(text, file);
    await writeFile(full, result.code);
    stripped.push({file, bytesIn: Buffer.byteLength(text), bytesOut: Buffer.byteLength(result.code), map: null});
  }
}
// Round 9173: two of the three languages move out of the bundle. Every row becomes `null`, which T() already reads as
// "show English", and the rows a visitor switches to arrive as one pack per language, named in the page so the loader
// and the service worker read the names out of the document rather than guessing them.
const { splitLanguages, packSource, packName } = await import('./split-languages.mjs');
const packs = { hi: {}, gu: {} };
const keptRows = [];
let movedRows = 0;
for (const file of included.filter((f) => /^app-.*\.js$/.test(f))) {
  const full = path.join(out, file);
  const result = splitLanguages(await readFile(full, 'utf8'), file);
  await writeFile(full, result.code);
  Object.assign(packs.hi, result.packs.hi);
  Object.assign(packs.gu, result.packs.gu);
  movedRows += result.moved;
  keptRows.push(...result.kept);
}
const packFiles = {};
for (const lang of ['hi', 'gu']) {
  const source = packSource(lang, packs[lang]);
  const name = packName(lang, source);
  await writeFile(path.join(out, name), source);
  packFiles[lang] = name;
  included.push(name);
}
// The page names the packs, so nothing has to guess a content-hashed filename.
const pagePath = path.join(out, 'index.html');
let page = await readFile(pagePath, 'utf8');
// Round 9174: the marker says this page was split, so a page that names no pack for a language is a build error rather
// than a source page carrying every row inline. The loader reads it, and the repo's own index.html does not have it.
const tags = '<meta name="vp-lang-split" content="1">\n<meta name="vp-lang-hi" content="' + packFiles.hi + '">\n<meta name="vp-lang-gu" content="' + packFiles.gu + '">\n';
page = page.replace('</head>', tags + '</head>');
await writeFile(pagePath, page);
const languages = { moved: movedRows, kept: keptRows, packs: packFiles };
const sha = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim();
const maps = stripped.filter(x => x.map).map(x => x.map);
const info = {name: pkg.name, version: pkg.version, sourceCommit: sha, inputKey: key, files: included, maps, stripped, languages};
await writeFile(path.join(out, 'BUILD-INFO.json'), JSON.stringify(info, null, 2) + '\n');
const {scripts, devDependencies, ...published} = pkg;
await writeFile(path.join(out, 'package.json'), JSON.stringify(published, null, 2) + '\n');
await copyFile(path.join(root, 'PACKAGING.md'), path.join(out, 'README.md'));
// Refuse accidentally embedded credentials before creating distributable archives.
for (const file of [...included, 'package.json', 'README.md', 'BUILD-INFO.json']) {
  const text = await readFile(path.join(out, file), 'utf8');
  if (/github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text)) {
    throw new Error('Credential-like content in distribution: ' + file);
  }
}
await publishBuild();
console.log(JSON.stringify({reused: false, out: path.join(finalDist, 'video-player'), version: pkg.version,
                            sourceCommit: sha, inputKey: key, files: included}, null, 2));
