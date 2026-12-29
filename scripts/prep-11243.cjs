// Round 11243 (worker 14): the shelf's count line and its 20-file / 250 MB cap counted every stored entry, including
// copies whose bytes the browser had cleaned up. Measured: after every copy's bytes were gone, the shelf still read
// "Offline files: 20 · 40 KB of 250 MB" and refused a new save for room that was not used. A copy you cannot open is not
// a copy, so both the count and the cap now count only usable copies (the shelf's own usable437 rule). Nothing is
// deleted: broken rows stay visible with their health line. Idempotent.
const fs = require('fs');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
const oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!oldBundle) throw new Error('the base index.html names no bundle');
const oldSha = crypto.createHash('sha256').update(execSync('git show HEAD:' + oldBundle, { cwd, maxBuffer: 1 << 28 })).digest('hex');

const currentBundle = bundleName();
let file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

const OLD_COUNT = `$("offlineCount432").textContent=rows.length?T("Offline files: {n} \u00b7 {size} of 250 MB").replace('{n}',rows.length).replace('{size}',(typeof window.__vpSize9485==="function")?window.__vpSize9485(rows.reduce(function(n,x){return n+x.size;},0)):((rows.reduce(function(n,x){return n+x.size;},0)/1048576).toFixed(1)+" MB")):T("No offline files yet. Choose files you own from this device.");`;
const NEW_COUNT = `$("offlineCount432").textContent=rows.length?(function(){var ok10510=rows.filter(function(x){return x.usable437;}),by10510=ok10510.reduce(function(n,x){return n+x.size;},0);return T("Offline files: {n} \u00b7 {size} of 250 MB").replace('{n}',ok10510.length).replace('{size}',(typeof window.__vpSize9485==="function")?window.__vpSize9485(by10510):((by10510/1048576).toFixed(1)+" MB"));})():T("No offline files yet. Choose files you own from this device.");`;

const OLD_GUARD = `if(!f||!f.size||f.size>100*1048576||!(/^(audio|video)\\//.test(f.type)||/\\.(mp4|webm|mkv|mov|m4v|mp3|m4a|aac|ogg|oga|opus|wav|flac)$/i.test(f.name)))return 'failed';`;
const NEW_GUARD = OLD_GUARD + `
      // Round 11243: the cap counts usable copies. An entry whose bytes the browser cleaned up is a row with a health
      // line, not a copy, so it neither fills the shelf nor claims room in it.
      var ok10510=[];try{ok10510=(await all()).filter(function(x){return x.usable437;});}catch(e10510){ok10510=[];}
      var by10510=ok10510.reduce(function(n,x){return n+x.size;},0);
      if(ok10510.length>=20||by10510+f.size>250*1048576)return 'failed';`;

const OLD_CAP = `if(old.length>=20||old.reduce(function(n,x){return n+x.size;},0)+f.size>250*1048576)return;`;
const NEW_CAP = `/* Round 11243: the cap is decided above, on usable copies. */`;

if (s.indexOf('ok10510.length>=20') >= 0) {
  console.log('prep: the shelf already counts usable copies');
} else {
  if (s.split(OLD_COUNT).length - 1 !== 1) throw new Error('the count line was not found exactly once');
  if (s.split(OLD_GUARD).length - 1 !== 1) throw new Error('the save guard was not found exactly once');
  if (s.split(OLD_CAP).length - 1 !== 1) throw new Error('the old cap line was not found exactly once');
  s = s.replace(OLD_COUNT, NEW_COUNT).replace(OLD_GUARD, NEW_GUARD).replace(OLD_CAP, NEW_CAP);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the count line and the cap count usable copies only');
}

run('node scripts/vp-relink.cjs ' + currentBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-11243.py', 'scripts/prep-11243.cjs',
  'tests/round11243-a-shelf-of-broken-copies-says-so.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-11243.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md', 'rounds/NUMBERS.md'].join(' '), { cwd, stdio: 'inherit' });
fs.appendFileSync(cwd + '/scripts/patch-11243.py', 'WHOLEFILE_9 = "' + oldBundle + ' ' + oldSha + ' absent"\n');
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-11243.py');
