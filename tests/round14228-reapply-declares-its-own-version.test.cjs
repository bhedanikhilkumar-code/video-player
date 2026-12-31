// GUARD-BUDGET: 240 s - three fixture landings drive scripts/land.py --reapply through the real gate; GitHub is stubbed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { fixtureRepo } = require('./fixture-repo.cjs');

function exercise(kind, number) {
  const fx = fixtureRepo();
  const branches = fx.rootBranches();
  try {
    const app = kind !== 'tooling';
    const file = app ? 'manifest.webmanifest' : 'docs/GUIDE.md';
    const write = (p, text) => fs.writeFileSync(path.join(fx.dir, p), text);
    const read = p => fs.readFileSync(path.join(fx.dir, p), 'utf8');
    const basePackage = read('package.json');
    const before = JSON.parse(basePackage).version;
    const [major, minor] = before.split('.').map(Number);
    const after = minor === 9 ? `${major + 1}.0.0` : `${major}.${minor + 1}.0`;
    const bumped = basePackage.replace(/("version"\s*:\s*")[^"]+/, (_, prefix) => prefix + after);
    const git = (...a) => execFileSync('git', a, { cwd: fx.dir, encoding: 'utf8' }).trim();
    const msg = path.join(fx.work, 'message');
    fs.writeFileSync(msg, `Round ${number} (w13): version declaration fixture\n`);
    const initial = path.join(fx.work, 'initial.py');
    const reapplied = path.join(fx.work, 'reapplied.py');
    const files = app ? [file, 'package.json'] : [file];
    // Start with a complete prepared tree. Only the in-lock re-apply leaves the version bump to the lander.
    write(file, read(file) + '\n');
    if (app) write('package.json', bumped);
    execFileSync('python3', ['scripts/mkpatch.py', initial, fx.head, ...files], { cwd: fx.dir });
    const script = path.join(fx.work, 'reapply.sh');
    fs.writeFileSync(script, [
      'set -eu',
      'git reset -q --hard "$VP_BASE"',
      `printf '\\n\\n' >> ${file}`,
      ...(kind === 'foreign' ? ["printf '\\n' >> package.json"] : []),
      `python3 scripts/mkpatch.py '${reapplied}' "$VP_BASE" ${file}`,
      'printf "base %s\\n" "$VP_BASE"',
      `printf 'files ${files.join(' ')}\\n'`,
      `printf 'patch ${reapplied}\\n'`,
    ].join('\n') + '\n');
    const res = fx.run([
      '--branch', `w13/${number}-reapply-version`, '--lane', 'w13', '--base', fx.head,
      '--message-file', msg, '--title-file', msg, '--body-file', msg, '--files', ...files,
      '--patch', initial, '--fix-version', '--no-prep', '--no-guards', '--contends', '--reapply', `sh '${script}'`,
      ...(app ? [] : ['--tooling']),
    ], { timeout: 105000 });
    const out = `${res.stdout || ''}${res.stderr || ''}${res.error || ''}`;
    assert.equal(git('rev-parse', 'HEAD'), fx.head, 'only the stub can receive a commit');
    assert.equal(fx.rootBranches(), branches, 'fixture must not write any branches in the source repo');
    const additions = fx.calls().filter(c => c.path === '/graphql')
      .flatMap(c => c.body?.variables?.input?.fileChanges?.additions || []);
    const packages = additions.filter(entry => entry.path === 'package.json');
    if (kind === 'foreign') {
      assert.notEqual(res.status, 0, out);
      assert.match(out, /(?:worktree has changes this patch did not make|unauthored removal)[\s\S]*package\.json/, out);
      assert.doesNotMatch(out, /gate OK on the re-applied tree/, out);
      assert.deepEqual(additions, [], 'a refused package never reaches a commit request');
      console.log('REFUSE an undeclared package.json change alongside the automatic bump');
      return;
    }
    assert.ifError(res.error);
    assert.match(out, /gate OK on the re-applied tree/, out);
    assert.equal(read('package.json'), app ? bumped : basePackage, 'only the expected version bytes may change');
    if (app) {
      assert.equal(packages.length, 1, 'the commit request must carry package.json');
      assert.equal(Buffer.from(packages[0].contents, 'base64').toString('utf8'), bumped);
      assert.match(out, /--fix-version wrote /, out);
      assert.doesNotMatch(fs.readFileSync(reapplied, 'utf8'), /package\.json/, 'the reapply script does not author package.json');
      console.log(`ACCEPT app reapply, with the lander writing ${before} -> ${after} and the gate accepting it`);
    } else {
      assert.doesNotMatch(out, /--fix-version wrote /, out);
      assert.ok(additions.some(entry => entry.path === file), 'the accepted tooling edit reaches the commit request');
      assert.deepEqual(packages, [], 'tooling carries no package.json change');
      console.log(`ACCEPT tooling reapply, package.json unchanged at ${before}`);
    }
  } finally {
    fx.cleanup();
  }
}

exercise('tooling', '99431');
exercise('app', '99432');
exercise('foreign', '99433');
console.log('PASS the re-applied tree accepts the lander version write and still rejects unrelated package changes');
