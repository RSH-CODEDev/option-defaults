const assert = require('node:assert/strict');
const { join } = require('node:path');
const { defaults } = require('@rsh-codedev/defaults');

assert.equal(require.resolve('@rsh-codedev/defaults'), join(__dirname, 'node_modules', '@rsh-codedev', 'defaults', 'lib', 'cjs', 'index.js'));
assert.deepEqual(defaults({ port: 80, extra: true }, { port: 8080 }), { port: 80 });
