#!/usr/bin/env python3
"""Round 17540 (w12): the alarm fade-in waits the minutes each chip names."""
import io, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
G = os.path.join(ROOT, 'tests', 'round17540-alarm-fade-in-waits-the-minutes-each-chip-names.browser.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
FILES = ['scripts/prep-17540.py', 'tests/round17540-alarm-fade-in-waits-the-minutes-each-chip-names.browser.cjs', 'docs/guard-health.md']
MARK = 'Round 17540'
SRC = r'''// GUARD-BUDGET: 90 s - three choices on one page (Off, 1 min, 3 min), each rung with clock jumps, measured 27 s alone on this box.
// Round 17540 (w12, timers lane): "Alarm fade-in" offers Off / 1 min / 3 min (prefs.alarm290.fade) and promises "The alarm
// starts soft and rises to the ring volume over this long." Two guards touch the row and both read 1 min only: round16707
// checks the chip's word and the keyboard, round10766 checks that a one-minute fade reaches a downloaded alarm. Off and 3 min
// were never measured at their own lengths.
// Measured on the tip with the step interval fixed at a minute's worth (so 3 min rose in one minute): RED in 27 s, "a whole
// minute in a three minute fade is still one step up, not the ring volume, at 80"; with 3 min clamped to 1 min: RED in 25 s,
// the same sentence; with the Off gate dropped (so Off ramps from soft): RED in 18 s, "with the fade off the alarm starts at
// the ring volume, not soft, at 20". round10766 stays GREEN under the first mutation - it only ever sets 1 min.
// Clean: 27 s, three choices, 0 wrong.
// Run: NODE_PATH=<node_modules> node tests/round17540-alarm-fade-in-waits-the-minutes-each-chip-names.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);
run(async({p,boot,pick,files})=>{
  const vol=()=>p.locator('#lpVideo').evaluate(v=>Math.round(v.volume*100));
  const fade=()=>p.evaluate(()=>{const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');return (pr.alarm290||{}).fade;});
  const chip=(label)=>p.locator('#alarmFadeChips297 button').filter({hasText:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')}).first().click();
  const evening=()=>p.evaluate(()=>{window.__vpPrefs.volume=50;const v=document.querySelector('#lpVideo');v.volume=0.5;return Math.round(v.volume*100);});
  const ring=async()=>{await p.evaluate(()=>window.__vpAlarmRing295());await p.waitForTimeout(200);};
  await boot();
  await p.evaluate(()=>{
    const pr=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');
    pr.lang='en'; pr.volume=50;
    pr.alarm290={on:true,hh:7,mm:0,vol:80,fade:0,src:'',skip:'',last:'',days:[]};
    localStorage.setItem('vp-prefs.v1',JSON.stringify(pr));
  });
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await pick([files[0]]);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.loop=true;v.volume=0.5;return v.play();});
  await p.waitForFunction(()=>{const v=document.querySelector('#lpVideo');return v&&!v.paused&&v.readyState>=2;},null,{timeout:8000});
  await p.waitForTimeout(400);
  assert.equal(await vol(),50,'premise: the file is ringing at the evening volume before the alarm');
  assert.equal(await p.evaluate(()=>document.querySelectorAll('#alarmFadeChips297 button').length),3,'premise: the row carries its three chips');
  T('playing');
  // the fade's step timer is created by the ring itself, so the clock can go in after boot
  await p.clock.install();

  // Off: the alarm comes in at the ring volume at once, and nothing steps it up afterwards
  await chip('Off'); await p.waitForTimeout(150);
  assert.equal(await fade(),0,'the Off chip writes 0 to the fade, the store holds '+await fade());
  await ring();
  assert.equal(await vol(),80,'with the fade off the alarm starts at the ring volume, not soft, at '+await vol());
  await p.clock.runFor(12500);
  assert.equal(await vol(),80,'and it stays there, there is no rise to walk, at '+await vol());
  T('off ok');

  // 1 min: soft start, one step twelve seconds in, the ring volume a minute in
  await evening();
  await chip('1 min'); await p.waitForTimeout(150);
  assert.equal(await fade(),60,'the 1 min chip writes 60, the store holds '+await fade());
  await ring();
  assert.equal(await vol(),20,'with a one minute fade the alarm starts soft at 20, at '+await vol());
  await p.clock.runFor(11000);
  assert.equal(await vol(),20,'eleven seconds in it is still soft, the first step is at twelve, at '+await vol());
  await p.clock.runFor(1500);
  assert.equal(await vol(),32,'twelve seconds in it is one step up (20 + 60/5), at '+await vol());
  await p.clock.runFor(48000);
  assert.equal(await vol(),80,'and a minute in it is at the ring volume, at '+await vol());
  T('1 min ok');

  // 3 min: the same shape over three minutes - still one step up a whole minute in
  await evening();
  await chip('3 min'); await p.waitForTimeout(150);
  assert.equal(await fade(),180,'the 3 min chip writes 180, the store holds '+await fade());
  await ring();
  assert.equal(await vol(),20,'with a three minute fade the alarm starts soft at 20, at '+await vol());
  await p.clock.runFor(60000);
  assert.equal(await vol(),32,'a whole minute in a three minute fade is still one step up, not the ring volume, at '+await vol());
  await p.clock.runFor(120500);
  assert.equal(await vol(),80,'and three minutes in it is at the ring volume, at '+await vol());
  T('3 min ok');
  console.log('PASS the alarm fade-in waits the minutes each chip names');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

'''
ROW = """
## Three alarm fade-in choices, and the guards that only ever set 1 min

"Alarm fade-in" offers Off / 1 min / 3 min (`prefs.alarm290.fade`) and promises the alarm starts soft and rises to the ring
volume over that long. Two guards touch the row and both read 1 min: round16707 checks the chip's word and the keyboard,
round10766 checks that a one-minute fade reaches a downloaded alarm. The ring's step interval is
`Math.max(5000, Math.round(span * 1000 / steps))` over five steps, so 3 min rises over three minutes - and nothing measured it.
Fixed at a minute's worth, 3 min rises in one minute with both guards green.

`round17540-alarm-fade-in-waits-the-minutes-each-chip-names` clicks each chip, rings the alarm with a downloaded file
playing and drives the page clock: Off is at the ring volume at once, 1 min is soft at 20, one step up at twelve seconds and at
the ring volume a minute in, 3 min is still one step up a whole minute in and reaches the ring volume three minutes in. Clean:
27 s, GUARD-BUDGET 90 s.

Red-first: step interval fixed at a minute RED in 27 s ("a whole minute in a three minute fade is still one step up, not the
ring volume, at 80"), 3 min clamped to 1 min RED in 25 s, the Off gate dropped RED in 18 s ("with the fade off the alarm starts
at the ring volume, not soft, at 20"). round10766 stays green under the first mutation.

The clock goes in after boot: the fade's step interval is created by the ring, not at page load.
"""
io.open(G, 'w', encoding='utf-8').write(SRC)


def plan(base):
    print('base ' + base)
    print('files ' + ' '.join(FILES))
    print('patch scripts/patch-module-17540.py')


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

if '## Three alarm fade-in choices' not in reg0:
    io.open(REG, 'w', encoding='utf-8').write(reg0.rstrip('\n') + '\n' + ROW)
_dest = os.path.join(ROOT, 'scripts', 'prep-17540.py')
if os.path.abspath(__file__) != os.path.abspath(_dest):
    shutil.copy(__file__, _dest)
base = git_head()
subprocess.run([sys.executable, 'scripts/mkpatch.py', 'scripts/patch-module-17540.py', base] + FILES, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
back = io.open(G, encoding='utf-8').read()
if 'Round 17540' not in back or 'alarm-fade-in-waits' not in back:
    sys.exit('carry check failed: the guard is not the new one')
if '## Three alarm fade-in choices' not in io.open(REG, encoding='utf-8').read():
    sys.exit('carry check failed: the register does not record 17540')
plan(base)
