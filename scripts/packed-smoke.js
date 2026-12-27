import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const temp = await mkdtemp(path.join(os.tmpdir(), 'skill-fixture-diff-pack-'));
try {
  const [pack] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json'], {
    cwd: repo, encoding: 'utf8',
  }));
  const files = new Set(pack.files.map(({ path: file }) => file));
  for (const required of [
    'package.json', 'bin/skill-fixture-diff.js', 'src/index.js', 'src/report.js',
    'fixtures/pass/plan.actual.json', 'fixtures/pass/plan.expected.json',
    'fixtures/pass/run.actual.md', 'fixtures/pass/run.expected.md',
  ]) assert.ok(files.has(required), `packed artifact is missing ${required}`);

  const tarball = path.join(temp, pack.filename);
  execFileSync('npm', ['pack', '--pack-destination', temp], { cwd: repo, stdio: 'ignore' });
  const unpacked = path.join(temp, 'unpacked');
  execFileSync('mkdir', ['-p', unpacked]);
  execFileSync('tar', ['-xzf', tarball, '-C', unpacked]);
  const packageDir = path.join(unpacked, 'package');
  const manifest = JSON.parse(await readFile(path.join(packageDir, 'package.json'), 'utf8'));
  assert.equal(manifest.bin['skill-fixture-diff'], './bin/skill-fixture-diff.js');
  execFileSync(process.execPath, [path.join(packageDir, manifest.bin['skill-fixture-diff']), '--fixtures', path.join(packageDir, 'fixtures/pass'), '--format', 'markdown'], { stdio: 'ignore' });
  console.log('Packed artifact contains required files and CLI smoke passed.');
} finally {
  await rm(temp, { recursive: true, force: true });
}
