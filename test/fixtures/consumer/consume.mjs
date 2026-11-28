import assert from 'node:assert/strict';
import { defaults } from '@rsh-codedev/defaults';

assert.equal(import.meta.resolve('@rsh-codedev/defaults'),
  new URL('./node_modules/@rsh-codedev/defaults/lib/esm/index.js', import.meta.url).href);
assert.deepEqual(defaults({ server: { port: '80', extra: true } }, { server: { port: 8080 } }, {
  server: { port: { __DigestFn: Number, __ConditionFn: value => value === 80 } },
}), { server: { port: 80 } });
