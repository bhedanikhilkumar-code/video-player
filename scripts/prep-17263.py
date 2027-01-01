#!/usr/bin/env python3
"""Round 17263 (w12): one guard for the four break chips."""
import io, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
G = os.path.join(ROOT, 'tests', 'round17263-every-break-chip-fires-at-the-minutes-it-names.browser.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
FILES = ['scripts/prep-17263.py', 'tests/round17263-every-break-chip-fires-at-the-minutes-it-names.browser.cjs', 'docs/guard-health.md']
MARK = 'Round 17263'
SRC = r'''// Round 17263 (w12, timers lane): the Break reminder's four chips - 15, 30, 45 and 60 minutes - and the promise under them:
// "Suggests a rest after this much active watching." round10736 is named for this promise and reads one chip: it clicks 30
// min only to show ten minutes raises nothing, then measures the fire point at 15. Measured with the chip arming cut to
// Math.min(n, 15) - the 30, 45 and 60 chips counting fifteen while the store still says what the chip says - round10736
// stayed green in 25 s and this guard went red in 25 s on the 30-minute chip. So three of the four numbers were unchecked.
// This guard drives all four in one boot with the card's own tick and a stepped Date.now, and for each chip asserts: the
// chip writes its own number to vp-break.v1, nothing is asked one minute short of it, and the card is up two minutes past
// it, with its own words. It asserts it drove all four, so it cannot go quiet by finding none.
// Clean: 29 s. Under the Math.min mutation: red at 25 s.
// Run: NODE_PATH=<node_modules> node tests/round17263-every-break-chip-fires-at-the-minutes-it-names.browser.cjs
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,boot,pick,files})=>{
  const drive=ticks=>p.evaluate(n=>{
    const real=Date.now; let t=real(); Date.now=()=>t;
    try{ for(let i=0;i<n;i++){ t+=5000; window.__vpBreakTick(); } } finally { Date.now=real; }
    const c=document.getElementById('vpBreak');
    return {up:!!c, h3:c?c.querySelector('h3').textContent:null};
  },ticks);
  const stored=()=>p.evaluate(()=>{try{return localStorage.getItem('vp-break.v1');}catch(e){return null;}});
  const chip=label=>p.locator('#brkChips button',{hasText:label}).first();
  const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);

  await boot();
  await p.evaluate(()=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');pr.eyeRest=0;localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));});
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443,null,{timeout:60000});
  await pick([files[0]]);
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  await p.waitForTimeout(500);
  T('ready');

  const seen=[];
  for(const n of [15,30,45,60]){
    await chip(n+' min').click();
    await p.waitForTimeout(250);
    const wrote=await stored();
    assert.equal(wrote,String(n),'the chip that says '+n+' minutes writes '+n+' to the store (got '+wrote+')');
    const under=await drive((n-1)*12);
    assert.equal(under.up,false,'nothing is asked at '+(n-1)+' minutes of watching against the '+n+'-minute choice: '+JSON.stringify(under));
    const over=await drive(24);
    assert.equal(over.up,true,'and the '+n+'-minute chip asks at '+n+'+ minutes, not later: '+JSON.stringify(over));
    assert.match(over.h3,/Time for a short break\?/,'with its own words: '+over.h3);
    await p.evaluate(()=>document.getElementById('vpBreakGo').click());
    await p.waitForTimeout(150);
    seen.push(n);
  }
  assert.deepEqual(seen,[15,30,45,60],'all four chips were driven: '+JSON.stringify(seen));
  T('done');
  console.log('PASS all four break chips fire at the minutes they name');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

'''
ROW = """
## Four break chips, and the guard that read one of them

The Break reminder offers four chips - 15, 30, 45 and 60 minutes - and promises "Suggests a rest after this much active
watching." `round10736-the-break-chips-are-the-number-the-card-counts` is named for exactly that promise and reads one chip:
it clicks 30 min only to show that ten minutes of watching raises nothing, then clicks 15 min and measures the fire point
there.

Measured with the chip arming cut to `Math.min(n, 15)` in `index.html`, so the 30, 45 and 60 chips all count fifteen minutes
while the store still says what the chip says: `round10736` stayed GREEN in 25 s, and the new
`round17263-every-break-chip-fires-at-the-minutes-it-names` went RED in 25 s - "nothing is asked at 29 minutes of watching
against the 30-minute choice: {up: true}". Three of the four numbers could have been anything.

The new guard drives all four chips in one boot with the card's own tick (`window.__vpBreakTick`) and a stepped `Date.now`,
the driver `round10736` already uses. For each chip: the chip writes its own number to `vp-break.v1`, nothing is asked one
minute short of it, and the card is up two minutes past it, with its own words. It asserts it drove all four, so it cannot go
quiet by finding none. Clean: 29 s, 0 wrong. Under the same mutation: red at 25 s on the 30-minute chip.

`round10736` stays - its clamp promise and its "changing the chip starts the count again" case are real, and it is the guard
that measures the restart. What it never read is the other three numbers.
"""
io.open(G, 'w', encoding='utf-8').write(SRC)


def plan(base):
    print('base ' + base)
    print('files ' + ' '.join(FILES))
    print('patch scripts/patch-module-17263.py')


def git_head():
    return subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()


def base_reg(commit):
    out = subprocess.run(['git', 'show', commit + ':docs/guard-health.md'], cwd=ROOT, capture_output=True, text=True)
    return out.stdout if out.returncode == 0 else ''


if MARK in base_reg('HEAD'):
    print('this round is already on main, stopping')
    sys.exit(3)

try:
    here = io.open(G, encoding='utf-8').read()
    reg0 = io.open(REG, encoding='utf-8').read()
except FileNotFoundError:
    here, reg0 = '', ''

if MARK in here and MARK in reg0:
    print('already')
    plan(git_head())
    sys.exit(0)

if '## Four break chips' not in reg0:
    io.open(REG, 'w', encoding='utf-8').write(reg0.rstrip('\n') + '\n' + ROW)
_dest = os.path.join(ROOT, 'scripts', 'prep-17263.py')
if os.path.abspath(__file__) != os.path.abspath(_dest):
    shutil.copy(__file__, _dest)
base = git_head()
subprocess.run([sys.executable, 'scripts/mkpatch.py', 'scripts/patch-module-17263.py', base] + FILES, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
back = io.open(G, encoding='utf-8').read()
if 'Round 17263' not in back or 'every-break-chip-fires' not in back:
    sys.exit('carry check failed: the guard is not the new one')
if '## Four break chips' not in io.open(REG, encoding='utf-8').read():
    sys.exit('carry check failed: the register does not record 17263')
plan(base)
