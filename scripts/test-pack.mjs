import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const npm = process.env.npm_execpath;
const require = createRequire(import.meta.url);
assert(npm && /[\\/]npm-cli\.js$/i.test(npm), 'Run this check with npm run test:pack.');

const temp = mkdtempSync(join(tmpdir(), 'option-defaults-'));
const readJson = file => JSON.parse(readFileSync(file, 'utf8'));
const run = (args, cwd, env = process.env) => execFileSync(process.execPath, args, { cwd, env, stdio: 'inherit' });

function installTarball(cwd, filename) {
  // npm can export its allow-list to scripts and then reject it on a nested local install.
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([key]) => key.toLowerCase() !== 'npm_config_allow_scripts'));
  run([npm, 'install', '--offline', '--no-audit', '--no-fund', '--no-package-lock', '--ignore-scripts',
    `../${filename}`], cwd, env);
}

try {
  const source = readJson(join(root, 'package.json'));
  const output = JSON.parse(execFileSync(process.execPath, [npm, 'pack', '--json', '--pack-destination', temp], {
    cwd: root,
    encoding: 'utf8',
  }));
  const packed = Array.isArray(output) ? output[0] : output[source.name];
  assert.equal(packed.name, source.name);
  assert.equal(packed.version, source.version);
  assert.deepEqual(packed.files.map(file => file.path).sort(), [
    'LICENSE', 'README.md', 'lib/cjs/index.d.ts', 'lib/cjs/index.js', 'lib/cjs/package.json',
    'lib/esm/index.d.ts', 'lib/esm/index.js', 'package.json',
  ]);
  console.log(`Packed ${packed.filename} (${packed.files.length} files)`);

  const consumer = join(temp, 'consumer');
  cpSync(join(root, 'test', 'fixtures', 'consumer'), consumer, { recursive: true });
  writeFileSync(join(consumer, 'package.json'), '{"private":true}\n');
  installTarball(consumer, packed.filename);

  const installedDir = join(consumer, 'node_modules', source.name);
  const installed = readJson(join(installedDir, 'package.json'));
  for (const key of ['name', 'version', 'description', 'license', 'author', 'files', 'exports', 'main', 'module', 'types']) {
    assert.deepEqual(installed[key], source[key], `Installed ${key} matches the source manifest`);
  }
  assert.deepEqual(installed.exports['.'], {
    import: { types: installed.types, default: installed.module },
    require: { types: './lib/cjs/index.d.ts', default: installed.main },
  });
  assert.equal(installed.type, 'module');
  assert.equal(readJson(join(installedDir, 'lib', 'cjs', 'package.json')).type, 'commonjs');

  run(['consume.mjs'], consumer);
  run(['consume.cjs'], consumer);
  run([require.resolve('typescript/bin/tsc'), '--strict', '--module', 'Node16', '--moduleResolution', 'Node16',
    '--outDir', 'out', 'types.mts', 'types.cts'], consumer);
  run(['out/types.mjs'], consumer);
  run(['out/types.cjs'], consumer);
  console.log('ES module, CommonJS, and strict TypeScript consumers passed.');

} finally {
  rmSync(temp, { recursive: true, force: true });
}
