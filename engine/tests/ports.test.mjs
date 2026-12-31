import assert from 'node:assert/strict';
import { test } from 'node:test';

import { choosePorts, withEnvValues } from '../ports.mjs';

test('gives each name its own port, and skips a port that another checkout has in its settings or a program uses', () => {
  const ports = choosePorts({ names: ['APP_PORT', 'API_PORT'], taken: new Set([21000, 21002]) });

  assert.deepEqual(ports, { APP_PORT: 21001, API_PORT: 21003 });
});

test('replaces every old value of a name, and keeps all other lines', () => {
  const text = 'SECRET="a=b"\nAPP_PORT=8080\n# note\nexport APP_PORT=8081\nAPP_PORT_NAME=x\n';

  assert.equal(withEnvValues(text, { APP_PORT: 21001 }), 'SECRET="a=b"\n# note\nAPP_PORT_NAME=x\nAPP_PORT=21001\n');
});

test('starts a new line for the first value when the file does not end with one', () => {
  assert.equal(withEnvValues('SECRET=x', { APP_PORT: 21001 }), 'SECRET=x\nAPP_PORT=21001\n');
});
