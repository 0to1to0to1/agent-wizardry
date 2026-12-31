import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT_PATH = fileURLToPath(new URL('../statusline.sh', import.meta.url));
const CLOSE_TO_GOOD = 'finish this part soon';
const GOOD_REACHED = 'good place to stop: save the state, new session';
const CLOSE_TO_MAX = 'quality may drop: do not start new work';
const MAX_REACHED = 'start a new session now';

function runStatusLine({ model = 'claude-opus-5-6', tokens, compactAt = 400_000 }) {
  const input = {
    model: { id: model, display_name: 'Model' },
    context_window: {
      total_input_tokens: tokens,
      total_output_tokens: 500,
      context_window_size: 1_000_000,
      used_percentage: tokens === 0 ? null : (tokens * 100) / compactAt,
    },
  };

  return spawnSync('bash', [SCRIPT_PATH], { input: JSON.stringify(input), encoding: 'utf-8' });
}

function adviceOf(session) {
  const { stdout } = runStatusLine(session);
  const [, adviceRow = ''] = stdout.split('\n');

  return adviceRow.replace(/\u001b\[\d+m/g, '');
}

const LIMITS = [
  { model: 'claude-opus-5-6', closeToGood: 160_000, good: 200_000, closeToMax: 320_000, max: 360_000 },
  { model: 'claude-fable-5-2', closeToGood: 160_000, good: 200_000, closeToMax: 320_000, max: 360_000 },
  { model: 'claude-sonnet-5-5', closeToGood: 120_000, good: 150_000, closeToMax: 240_000, max: 300_000 },
  { model: 'claude-haiku-5-5', closeToGood: 80_000, good: 100_000, closeToMax: 160_000, max: 200_000 },
];

for (const { model, closeToGood, good, closeToMax, max } of LIMITS) {
  test(`changes the advice for ${model} exactly at each of its limits`, () => {
    const tokenCounts = [closeToGood - 1, closeToGood, good - 1, good, closeToMax - 1, closeToMax, max - 1, max];

    const advice = tokenCounts.map((tokens) => adviceOf({ model, tokens }));

    assert.deepEqual(advice, ['', CLOSE_TO_GOOD, CLOSE_TO_GOOD, GOOD_REACHED, GOOD_REACHED, CLOSE_TO_MAX, CLOSE_TO_MAX, MAX_REACHED]);
  });
}

test('gives an unknown model the lowest limits, because nothing is known about it', () => {
  const advice = adviceOf({ model: 'other-model', tokens: 100_000 });

  assert.equal(advice, GOOD_REACHED);
});

test('asks for a new session before an earlier compaction, because the user can lower the compaction limit', () => {
  const advice = adviceOf({ tokens: 135_000, compactAt: 150_000 });

  assert.equal(advice, MAX_REACHED);
});

test('shows only the usage row in a new session, because no tokens are counted yet', () => {
  const { stdout, stderr } = runStatusLine({ tokens: 0 });

  assert.equal(stdout.split('\n').length, 1);
  assert.match(stdout, /^Model\s+\| in:\s+0 /);
  assert.equal(stderr, '');
});
