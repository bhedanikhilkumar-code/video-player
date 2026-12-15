import { mkdir, readFile, writeFile, copyFile, rm, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) throw new Error('Use a stable semantic version');
// Before anything is removed or written: the strip needs acorn, and a lane should read one sentence about `npm install`
// rather than a half-written dist and a stack trace pointing at the stripper.
const { stripJs, stripHtml, sourceMap, checkParser } = await import('./strip-script.mjs');
checkParser();
const out = path.join(root, 'dist', 'video-player');
await rm(path.join(root, 'dist'), {recursive: true, force: true});
await mkdir(out, {recursive: true});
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
const sha = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim();
const maps = stripped.filter(x => x.map).map(x => x.map);
const info = {name: pkg.name, version: pkg.version, sourceCommit: sha, files: included, maps, stripped};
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
console.log(JSON.stringify({out, version: pkg.version, sourceCommit: sha, files: included}, null, 2));
