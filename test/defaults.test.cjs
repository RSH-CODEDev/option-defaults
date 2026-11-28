const defaults = require('@rsh-codedev/defaults').defaults;
const { deepEqual } = require('node:assert/strict');

let o = defaults(
  { so: { port: 80, domain: 'com', aaa: 222 } },
  { so: { port: 8080, domain: 'org' } },
  {
    so: {
      __Restricted: false,
      port: { __ConditionFn: v => [80, 8080].includes(v), __DigestFn: Number },
      domain: { __ConditionFn: v => ['org'].includes(v) },
      __ConditionFn: ({ port }) => port == 80,
    },
  },
  { canGoDeeper: true }
);
deepEqual(o, { so: { port: 80, domain: 'org', aaa: 222 } });
