import api = require('@rsh-codedev/defaults');

const settings: api.GlobalOptions = { globalRestricted: false };
const result = api.defaults({ port: 80, extra: true }, { port: 8080 }, {}, settings);
if (result.port !== 80 || result.extra !== true) {
  throw new Error('Unexpected CommonJS TypeScript consumer output');
}
