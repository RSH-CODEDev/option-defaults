import { defaults, type ConditionFn, type DigestFn, type DigestState, type GlobalOptions, type Manipulation } from '@rsh-codedev/defaults';

const asNumber: DigestFn<string, number> = Number;
const isPort: ConditionFn<number> = value => Number.isInteger(value) && value > 0;
const mode: DigestState = 'beforeCondition';
const settings: GlobalOptions = { globalDigestState: mode };
const rules: Manipulation = { server: { port: { __DigestFn: asNumber, __ConditionFn: isPort } } };

const simple = defaults({ port: 80 }, { port: 8080 });
const port: number = simple.port;
const mixed = defaults({ port: '80' }, { port: 8080 });
const dynamic = defaults({ server: { port: '3000' } }, { server: { port: 8080 } }, rules, settings);
const legacySettings = { globalDigestState: 'afterCondition' };
const legacy = defaults({ port: '80' }, { port: 8080 }, { port: { __DigestFn: Number } }, legacySettings);

if (port !== 80 || mixed.port !== '80' || dynamic.server.port !== 3000 || legacy.port !== 80) {
  throw new Error('Unexpected TypeScript consumer output');
}

function checkRejectedTypes() {
  // @ts-expect-error A string input can reach the result without conversion.
  const numericPort: number = mixed.port;
  // @ts-expect-error The typed settings accept only the three supported modes.
  const invalid: GlobalOptions = { globalDigestState: 'never' };
  return [numericPort, invalid];
}
