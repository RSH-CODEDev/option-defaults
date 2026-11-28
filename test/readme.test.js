import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const examples = [...readme.matchAll(/^```(js|cjs)\r?\n([\s\S]*?)^```/gm)];
const expected = [
  ['Basic ES module example', '{ port: 80 }'],
  ['Basic CommonJS example', '{ port: 80 }'],
  ['Nested conversion and validation example', [
    "{ server: { host: 'localhost', port: 3000 } }",
    "{ server: { host: 'localhost', port: 8080 } }",
  ].join('\n')],
  ['Unrestricted plugin example', "{ enabled: false, tags: [ 'preview' ], label: '' }"],
];

test('runs each README usage example and checks its output', async (t) => {
  assert.equal(examples.length, expected.length);
  for (const [index, [name, stdout]] of expected.entries()) {
    await t.test(name, () => {
      const [, language, input] = examples[index];
      const moduleType = language === 'js' ? 'module' : 'commonjs';
      const output = execFileSync(process.execPath, [`--input-type=${moduleType}`, '-'], {
        cwd: new URL('../', import.meta.url),
        encoding: 'utf8',
        input,
      });
      assert.equal(output.trim().replaceAll('\r\n', '\n'), stdout);
    });
  }
});
