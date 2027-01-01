const TOKENS_PER_PRICE = 1_000_000;
const LONG_PROMPT_TOKENS = 100_000;
const FAST = 'fast';

const DOLLARS_PER_MILLION = {
  'claude-fable-5-2': { input: 8, stored5m: 10, stored1h: 16, readAgain: 0.2, written: 40 },
  'claude-opus-5-6': { input: 4, stored5m: 5, stored1h: 8, readAgain: 0.2, written: 20 },
  'claude-opus-5-5': { input: 4, stored5m: 5, stored1h: 8, readAgain: 0.2, written: 20 },
  'claude-sonnet-5-6': { input: 2, stored5m: 2.5, stored1h: 4, readAgain: 0.1, written: 10 },
  'claude-sonnet-5-5': { input: 2, stored5m: 2.5, stored1h: 4, readAgain: 0.1, written: 10 },
  'claude-haiku-5-5': { input: 0.1, stored5m: 0.125, stored1h: 0.2, readAgain: 0.01, written: 0.5 },
};
const LONG_PROMPT_FACTOR = { 'claude-haiku-5-5': 5 };

function tokensOf(usage) {
  const stored1h = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;

  return {
    input: usage.input_tokens ?? 0,
    stored5m: (usage.cache_creation_input_tokens ?? 0) - stored1h,
    stored1h,
    readAgain: usage.cache_read_input_tokens ?? 0,
    written: usage.output_tokens,
  };
}

export function priceOf(model, usage) {
  const prices = DOLLARS_PER_MILLION[model];
  if (!prices || usage.speed === FAST) return null;

  const tokens = tokensOf(usage);
  const promptTokens = tokens.input + tokens.stored5m + tokens.stored1h + tokens.readAgain;
  const factor = promptTokens > LONG_PROMPT_TOKENS ? (LONG_PROMPT_FACTOR[model] ?? 1) : 1;
  const dollars = Object.keys(prices).reduce((total, part) => total + tokens[part] * prices[part], 0);

  return (dollars * factor) / TOKENS_PER_PRICE;
}
