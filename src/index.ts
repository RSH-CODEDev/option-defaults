export type DigestState = 'beforeCondition' | 'afterCondition' | 'onlyForCondition';
export type DigestFn<Input = any, Output = any> = (value: Input) => Output;
export type ConditionFn<Value = any> = (value: Value) => boolean | null | undefined;

export interface GlobalOptions {
  globalDigestState?: DigestState | null;
  canGoDeeper?: boolean | null;
  globalRestricted?: boolean | null;
}

export interface Manipulation {
  __DigestFn?: DigestFn;
  __ConditionFn?: ConditionFn;
  __DigestState?: DigestState | null;
  __Deeper?: boolean | null;
  __Restricted?: boolean | null;
  [key: string]: Manipulation | DigestFn | ConditionFn | DigestState | boolean | null | undefined;
}

type Options = Record<string, any>;
type ScalarOptions = Record<string, string | number | boolean | bigint | symbol | null | undefined>;
type FallbackValue<Value> = Exclude<Value, undefined> | (undefined extends Value ? null : never);
type FlatResult<Input, Fallback> = {
  [Key in keyof Fallback as Exclude<Key, symbol | '__proto__'>]: Key extends keyof Input
    ? Exclude<Input[Key], undefined> | FallbackValue<Fallback[Key]>
    : unknown;
};

export function defaults<Input extends ScalarOptions, Fallback extends ScalarOptions>(
  options: Input,
  defaultOptions: Fallback,
): FlatResult<Input, Fallback>;
export function defaults(
  options?: Options,
  defaultOptions?: Options,
  optionManipulations?: Manipulation,
  settings?: GlobalOptions,
): any;
export function defaults(
  options?: Options,
  defaultOptions?: Options,
  optionManipulations?: Options,
  settings?: Options,
): any;
export function defaults(
  options: Options = {},
  defaultOptions: Options = {},
  optionManipulations: Options = {},
  settings: Options = {},
): any {
  const resolvedSettings = {
    globalDigestState: settings.globalDigestState ?? 'beforeCondition',
    canGoDeeper: settings.canGoDeeper ?? true,
    globalRestricted: settings.globalRestricted ?? true,
  };
  return applyDefaults(options, defaultOptions, optionManipulations, resolvedSettings);
}

function applyDefaults(
  options: Options,
  defaultOptions: Options,
  rules: Options,
  settings: Required<GlobalOptions>,
): Options {
  const result: Options = {};

  for (const key of Object.keys(defaultOptions)) {
    const value = options[key];
    if (value === undefined) {
      result[key] = defaultOptions[key] ?? null;
      continue;
    }

    const rule = rules[key];
    const digestMode = rule?.__DigestState ?? settings.globalDigestState;
    const digestBefore = digestMode === 'beforeCondition' || digestMode === 'onlyForCondition';
    const conditionValue = digestBefore ? digest(value, rule) : value;
    if (!(rule?.__ConditionFn?.(conditionValue) ?? true)) {
      result[key] = defaultOptions[key] ?? null;
      continue;
    }

    // A rejected condition returns before deferred digestion can run.
    let finalValue = value;
    if (digestMode !== 'onlyForCondition') {
      finalValue = digestBefore ? conditionValue : digest(value, rule);
    }

    const shouldGoDeeper = rule?.__Deeper ?? settings.canGoDeeper;
    result[key] = shouldGoDeeper
      ? mergeNestedValue(finalValue, defaultOptions[key], rule, settings)
      : finalValue;
  }

  return applyRestrictions(result, options, rules.__Restricted ?? settings.globalRestricted);
}

function digest(value: any, rule: Manipulation | undefined): any {
  return rule?.__DigestFn ? rule.__DigestFn(value) : value;
}

function isPlainObject(value: any): boolean {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.prototype.toString.call(value) === '[object Object]';
}

function mergeNestedValue(value: any, fallback: any, rule: Options | undefined, settings: Required<GlobalOptions>): any {
  if (isPlainObject(value) && isPlainObject(fallback)) {
    return applyDefaults(value, fallback, rule ?? {}, settings);
  }
  return value;
}

function applyRestrictions(result: Options, options: Options, restricted: boolean | null): Options {
  if (restricted) return result;

  // Unrestricted mode historically includes inherited enumerable keys.
  for (const key in options) {
    if (result[key] === undefined) {
      result[key] = options[key];
    }
  }
  return result;
}
