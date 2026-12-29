// Round 13394 (w9): a job that needs a job which can be skipped must say always(), or the whole gate runs nothing.
//
// 13362 gave the four heavy jobs `needs: tipcheck`, and tipcheck runs only on the schedule. GitHub skips a job whose need
// was skipped, whatever the job's own `if:` says, so on every push and every dispatch all four skipped - run 51120232908 has
// every job skipped and the summary correctly red for "0 executed, 2285 missing". The gate ran nothing for twenty minutes.
//
// The rule this guard holds, rather than the fix's exact text: for every job that needs another job, if the needed job can
// evaluate false for any event, the needing job's `if:` must contain always(). That is the property GitHub requires, and it
// stays true whatever the conditions are rewritten to later.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

const pairs = JSON.parse(execFileSync('python3', ['-c', `
import json, yaml
d = yaml.safe_load(open('.github/workflows/ci.yml'))
jobs = d['jobs']
out = []
for name, job in jobs.items():
    needs = job.get('needs') or []
    if isinstance(needs, str):
        needs = [needs]
    for n in needs:
        dep = jobs.get(n) or {}
        if not dep.get('if'):
            continue
        own = str(job.get('if') or '')
        out.append({'job': name, 'needs': n, 'dep_if': str(dep.get('if')), 'own_if': own,
                    'has_always': 'always()' in own})
print(json.dumps(out))
`], { cwd: root, encoding: 'utf8' }));

assert.ok(pairs.length > 0, 'the workflow still has a job that needs a conditional job, so this rule is being checked');
for (const p of pairs) {
  assert.ok(p.has_always,
    `the job "${p.job}" needs "${p.needs}", which only runs when (${p.dep_if}); GitHub skips a job whose need was skipped `
    + `whatever its own if says, so "${p.job}" must carry always() in its if - it has ${JSON.stringify(p.own_if)}`);
}

// The four heavy jobs must still be gated by the tip check on the schedule, or the cron spends the shards every fire.
const gated = pairs.filter((p) => p.own_if.includes('needs.tipcheck.outputs.run'));
assert.ok(gated.length >= 4,
  'the heavy jobs still ask the tip check before they run: ' + JSON.stringify(pairs.map((p) => [p.job, p.own_if])));

console.log('round 13394: every job behind a skippable job carries always(), so the gate runs on push and dispatch');
