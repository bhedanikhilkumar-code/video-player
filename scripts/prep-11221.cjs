// Round 11221 (worker 14): with the numbers counting only usable copies, a shelf whose browser-cleaned copies linger
// still makes a person clear them one row at a time, each behind its own confirm, to get rid of the health lines. This
// adds one chip that clears the broken rows in one action. It deletes nothing that could be opened: only rows whose
// bytes are already gone. Idempotent.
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

const ANCHOR_INPUT = `var input=$("offlineFiles432"),pick=$("offlinePick432"),list=$("offlineRows432");`;
const ADD_BUTTON = ANCHOR_INPUT + `
    // Round 11221: one chip clears the rows whose bytes are already gone, instead of one confirm per row. The words are
    // the app's own: the health line's "missing or incomplete", Remove offline copy's verb, Saving offline copies' plural.
    Object.assign(TR_MSG, {"Remove the broken copies": ["\u0905\u0927\u0942\u0930\u0940 \u0915\u0949\u092a\u093f\u092f\u093e\u0901 \u0939\u091f\u093e\u090f\u0901", "\u0a85\u0aa7\u0ac2\u0ab0\u0ac0 \u0aa8\u0a95\u0ab2\u0acb \u0aa6\u0ac2\u0ab0 \u0a95\u0ab0\u0acb"], "Broken copies removed.": ["\u0905\u0927\u0942\u0930\u0940 \u0915\u0949\u092a\u093f\u092f\u093e\u0901 \u0939\u091f\u093e \u0926\u0940.", "\u0a85\u0aa7\u0ac2\u0ab0\u0ac0 \u0aa8\u0a95\u0ab2\u0acb \u0aa6\u0ac2\u0ab0 \u0a95\u0ab0\u0ac0."]});
    var brokenBtn10511=document.createElement('button');brokenBtn10511.type='button';brokenBtn10511.className='chip';brokenBtn10511.id='offlineClearBroken10511';brokenBtn10511.hidden=true;card.appendChild(brokenBtn10511);`;

const ANCHOR_PAINT = `pick.disabled=busy||!window.indexedDB;`;
const ADD_PAINT = ANCHOR_PAINT + `
      var broken10511=rows.filter(function(x){return !x.usable437;});brokenBtn10511.textContent=T("Remove the broken copies")+(broken10511.length?" ("+broken10511.length+")":"");brokenBtn10511.hidden=!broken10511.length;brokenBtn10511.disabled=busy;`;

const ANCHOR_HANDLER = `pick.addEventListener('click',function(){if(!busy)input.click();});`;
const ADD_HANDLER = `brokenBtn10511.addEventListener('click',async function(){
      if(busy)return;var gone=rows.filter(function(x){return !x.usable437;}).map(function(x){return x.id;});if(!gone.length)return;
      busy=true;paint();
      try{for(var i10511=0;i10511<gone.length;i10511++)await remove(gone[i10511]);session435=session435.filter(function(x){return gone.indexOf(x.id)<0;});status("Broken copies removed.");await refresh();}
      catch(e10511){status("The offline copy could not be removed. Try again; nothing was reported as deleted.");}
      finally{busy=false;paint();}
    });
    ` + ANCHOR_HANDLER;

if (s.indexOf('brokenBtn10511') >= 0) {
  console.log('prep: the broken-copies chip is already there');
} else {
  if (s.split(ANCHOR_INPUT).length - 1 !== 1) throw new Error('the shelf input anchor was not found exactly once');
  if (s.split(ANCHOR_PAINT).length - 1 !== 1) throw new Error('the paint anchor was not found exactly once');
  if (s.split(ANCHOR_HANDLER).length - 1 !== 1) throw new Error('the pick handler anchor was not found exactly once');
  s = s.replace(ANCHOR_INPUT, ADD_BUTTON).replace(ANCHOR_PAINT, ADD_PAINT).replace(ANCHOR_HANDLER, ADD_HANDLER);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the shelf offers one chip for the broken rows');
}

run('node scripts/vp-relink.cjs ' + currentBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-11221.py', 'scripts/prep-11221.cjs',
  'tests/round11221-the-broken-copies-clear-in-one-action.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-11221.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md', 'rounds/NUMBERS.md'].join(' '), { cwd, stdio: 'inherit' });
fs.appendFileSync(cwd + '/scripts/patch-11221.py', 'WHOLEFILE_9 = "' + oldBundle + ' ' + oldSha + ' absent"\n');
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-11221.py');
