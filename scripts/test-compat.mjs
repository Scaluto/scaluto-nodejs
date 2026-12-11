// Builds the SDK, packs it exactly as `npm publish` would, installs that
// tarball into fixture projects under test/compat/{cjs,esm,ts}, and runs
// each one — proving dual CJS/ESM/TypeScript support against the actual
// packed artifact rather than the source tree.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(fileURLToPath(import.meta.url), '../..');
const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { stdio: 'inherit', ...opts });
const runCapture = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { encoding: 'utf8', ...opts }).trim();

console.log('> npm run build');
run('npm', ['run', 'build'], { cwd: repoRoot });

const packDir = mkdtempSync(join(tmpdir(), 'scaluto-pack-'));
console.log(`> npm pack --pack-destination ${packDir}`);
const tarballName = runCapture('npm', ['pack', '--pack-destination', packDir, '--silent'], {
  cwd: repoRoot,
});
const tarballPath = join(packDir, tarballName);

const fixtures = ['cjs', 'esm', 'ts'];
try {
  for (const fixture of fixtures) {
    const dir = join(repoRoot, 'test', 'compat', fixture);
    console.log(`\n--- ${fixture} ---`);
    if (fixture === 'ts') {
      // Installs the fixture's own devDependencies (typescript) first.
      run('npm', ['install', '--no-audit', '--no-fund'], { cwd: dir });
    }
    run('npm', ['install', '--no-save', '--no-audit', '--no-fund', tarballPath], { cwd: dir });

    if (fixture === 'cjs') {
      run('node', ['test.cjs'], { cwd: dir });
    } else if (fixture === 'esm') {
      run('node', ['test.mjs'], { cwd: dir });
    } else if (fixture === 'ts') {
      run('npx', ['tsc', '-p', 'tsconfig.json'], { cwd: dir });
      console.log('OK: TypeScript compatibility verified (type-check only)');
    }
  }
  console.log('\nAll compatibility checks passed.');
} finally {
  rmSync(packDir, { recursive: true, force: true });
  for (const fixture of fixtures) {
    const dir = join(repoRoot, 'test', 'compat', fixture);
    rmSync(join(dir, 'node_modules'), { recursive: true, force: true });
    rmSync(join(dir, 'package-lock.json'), { force: true });
  }
}
