import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaults } from '@rsh-codedev/defaults';

test('uses fallbacks for missing and undefined values and preserves other falsy values', () => {
  assert.deepEqual(
    defaults(
      { unset: undefined, nullable: null, flag: false, count: 0, label: '' },
      { missing: 1, unset: 2, nullable: 3, flag: true, count: 4, label: 'label', empty: undefined },
    ),
    { missing: 1, unset: 2, nullable: null, flag: false, count: 0, label: '', empty: null },
  );
});

test('recurses into nested objects while keeping arrays whole', () => {
  const input = { server: { host: 'localhost', extra: true }, ports: [80] };
  const fallback = { server: { host: 'example.org', port: 8080 }, ports: [443, 8080] };
  const result = defaults(input, fallback);
  assert.deepEqual(result, { server: { host: 'localhost', port: 8080 }, ports: [80] });
  assert.equal(result.ports, input.ports);
  assert.deepEqual(input, { server: { host: 'localhost', extra: true }, ports: [80] });
  assert.deepEqual(fallback, { server: { host: 'example.org', port: 8080 }, ports: [443, 8080] });
});

test('supports global and per-key recursion settings', () => {
  const input = { server: { host: 'localhost' } };
  const fallback = { server: { port: 8080 } };
  assert.deepEqual(defaults(input, fallback, {}, { canGoDeeper: false }), input);
  assert.deepEqual(defaults(input, fallback, { server: { __Deeper: false } }), input);
  assert.deepEqual(defaults(input, fallback, { server: { __Deeper: true } }, { canGoDeeper: false }), {
    server: { port: 8080 },
  });
});

test('applies global and nested key restrictions', () => {
  const input = { server: { port: 80, host: 'localhost' }, extra: true };
  const fallback = { server: { port: 8080 } };
  assert.deepEqual(defaults(input, fallback), { server: { port: 80 } });
  assert.deepEqual(defaults(input, fallback, {}, { globalRestricted: false }), input);
  assert.deepEqual(defaults(input, fallback, { __Restricted: false }, { globalRestricted: true }), {
    server: { port: 80 }, extra: true,
  });
  assert.deepEqual(defaults(input, fallback, { server: { __Restricted: false } }), {
    server: { port: 80, host: 'localhost' },
  });
});

test('fills missing values across multiple levels of nested objects', () => {
  const input = { user: { name: 'Alice', settings: { theme: 'dark' } } };
  const fallback = { user: { name: 'Guest', settings: { theme: 'light', lang: 'en' } } };
  assert.deepEqual(defaults(input, fallback), {
    user: { name: 'Alice', settings: { theme: 'dark', lang: 'en' } },
  });
});

test('includes inherited enumerable extras in unrestricted mode', () => {
  const input = Object.assign(Object.create({ inherited: 2 }), { own: 1 });
  assert.deepEqual(defaults(input, {}, {}, { globalRestricted: false }), { own: 1, inherited: 2 });
  assert.deepEqual(defaults(input, {}), {});
});

test('does not write defaults into the fourth argument', () => {
  const settings = {};
  assert.deepEqual(defaults({ port: 80 }, { port: 8080 }, {}, settings), { port: 80 });
  assert.deepEqual(settings, {});
  assert.deepEqual(defaults({}, { port: 8080 }, {}, Object.freeze({})), { port: 8080 });
});

test('keeps independent calls isolated when they share settings', () => {
  const shared = { globalRestricted: false };
  const input = { server: { port: 80 }, extra: true };
  const fallback = { server: { port: 8080, host: 'localhost' } };
  assert.deepEqual(defaults(input, fallback, { __Restricted: true, server: { __Deeper: false } }, shared), {
    server: { port: 80 },
  });
  assert.deepEqual(defaults(input, fallback, {}, shared), { server: { port: 80, host: 'localhost' }, extra: true });
  assert.deepEqual(shared, { globalRestricted: false });
});

test('uses the fallback without calling callbacks for absent or undefined values', () => {
  const calls = [];
  const rule = {
    __DigestFn(value) { calls.push(['digest', value]); return 80; },
    __ConditionFn(value) { calls.push(['condition', value]); return true; },
  };
  assert.deepEqual(defaults({}, { port: 8080 }, { port: rule }), { port: 8080 });
  assert.deepEqual(defaults({ port: undefined }, { port: 8080 }, { port: rule }), { port: 8080 });
  assert.deepEqual(calls, []);
});

test('passes supplied falsy values to callbacks and accepts frozen inputs and rules', () => {
  const calls = [];
  const fallback = Object.freeze({ value: 8080 });
  const rule = Object.freeze({
    __DigestFn(value) {
      calls.push(['digest', value]);
      return value;
    },
    __ConditionFn(value) {
      calls.push(['condition', value]);
      return true;
    },
  });
  const rules = Object.freeze({ value: rule });
  for (const value of [null, false, 0, '']) {
    assert.deepEqual(defaults(Object.freeze({ value }), fallback, rules), { value });
  }
  assert.deepEqual(calls, [
    ['digest', null], ['condition', null], ['digest', false], ['condition', false],
    ['digest', 0], ['condition', 0], ['digest', ''], ['condition', ''],
  ]);
});

for (const [mode, accepted, rejected, port] of [
  ['beforeCondition', [['digest', '80'], ['condition', 80]], [['digest', '80'], ['condition', 80]], 80],
  ['afterCondition', [['condition', '80'], ['digest', '80']], [['condition', '80']], 80],
  ['onlyForCondition', [['digest', '80'], ['condition', 80]], [['digest', '80'], ['condition', 80]], '80'],
]) {
  test(`runs callbacks in ${mode} order when the condition passes or fails`, () => {
    for (const [passes, expectedCalls, expectedPort] of [[true, accepted, port], [false, rejected, 8080]]) {
      const calls = [];
      const rule = {
        __DigestFn(value) { calls.push(['digest', value]); return Number(value); },
        __ConditionFn(value) { calls.push(['condition', value]); return passes; },
      };
      assert.deepEqual(defaults({ port: '80' }, { port: 8080 }, { port: rule }, { globalDigestState: mode }), {
        port: expectedPort,
      });
      assert.deepEqual(calls, expectedCalls);
    }
  });
}

test('uses the per-key digest mode in place of the global mode', () => {
  assert.deepEqual(defaults({ port: '80' }, { port: 8080 }, {
    port: { __DigestState: 'onlyForCondition', __DigestFn: Number, __ConditionFn: value => value === 80 },
  }, { globalDigestState: 'afterCondition' }), { port: '80' });
});
