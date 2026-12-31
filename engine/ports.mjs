const FIRST_PORT = 21000;
const VARIABLE_OF_LINE = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/;

export function choosePorts({ names, taken }) {
  const ports = {};
  let port = FIRST_PORT;
  for (const name of names) {
    while (taken.has(port)) port += 1;
    ports[name] = port;
    port += 1;
  }

  return ports;
}

export function withEnvValues(text, values) {
  const kept = text.split('\n').filter((line) => !Object.hasOwn(values, line.match(VARIABLE_OF_LINE)?.[1] ?? ''));
  const keptText = kept.join('\n');
  const separator = keptText === '' || keptText.endsWith('\n') ? '' : '\n';
  const added = Object.entries(values).map(([name, value]) => `${name}=${value}\n`);

  return `${keptText}${separator}${added.join('')}`;
}
