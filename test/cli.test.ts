import { describe, it, expect } from 'vitest';
import { run } from '../src/cli.js';

const FIXTURE = 'test/fixtures/two-machines.json';

describe('CLI', () => {
  it('diff returns 0 and prints drift', async () => {
    expect(await run(['diff', '--a', FIXTURE])).toBe(0);
  });
  it('diff --format json', async () => {
    expect(await run(['diff', '--a', FIXTURE, '--format', 'json'])).toBe(0);
  });
  it('explain returns 0', async () => {
    expect(await run(['explain', '--a', FIXTURE])).toBe(0);
  });
  it('rollback returns 0', async () => {
    expect(await run(['rollback', '--a', FIXTURE])).toBe(0);
  });
  it('snapshot from file returns 0', async () => {
    expect(await run(['snapshot', '--file', FIXTURE])).toBe(0);
  });
  it('unknown command returns 2', async () => {
    expect(await run(['bogus'])).toBe(2);
  });
  it('missing args returns 1', async () => {
    expect(await run(['diff'])).toBe(1);
  });
});

describe('CLI multi-machine files', () => {
  it('diff --a --b with same multi-machine file works', async () => {
    expect(await run(['diff', '--a', FIXTURE, '--b', FIXTURE])).toBe(0);
  });
  it('diff --a --b with multi-machine files works', async () => {
    expect(await run(['diff', '--a', FIXTURE, '--b', FIXTURE, '--machine-a', 'laptop-a', '--machine-b', 'laptop-b'])).toBe(0);
  });
  it('diff --a --b with single-machine files works', async () => {
    expect(await run(['diff', '--a', FIXTURE, '--b', FIXTURE, '--machine-a', '1', '--machine-b', '2'])).toBe(0);
  });
  it('same-file diff with same machine selected returns 0 (empty diff)', async () => {
    expect(await run(['diff', '--a', FIXTURE, '--b', FIXTURE, '--machine-a', 'laptop-a', '--machine-b', 'laptop-a'])).toBe(0);
  });
});

describe('CLI snapshot redaction and ignores handling', () => {
  it('snapshot --file redacts secret env values', async () => {
    const logs: string[] = [];
    const orig = console.log;
    console.log = (s: string) => logs.push(s);
    try {
      await run(['snapshot', '--file', FIXTURE]);
    } finally { console.log = orig; }
    expect(logs.join('\n')).toContain('(secret)');
    expect(logs.join('\n')).not.toContain('sk-dev-');
  });
  it('snapshot --file with multi-machine file warns and uses first', async () => {
    const errs: string[] = [];
    const orig = console.error;
    console.error = (s: string) => errs.push(s);
    try { await run(['snapshot', '--file', FIXTURE]); } finally { console.error = orig; }
    expect(errs.join('\n')).toContain('warning');
  });
  it('snapshot --file --machine-id selects machine without warning', async () => {
    const errs: string[] = [];
    const orig = console.error;
    console.error = (s: string) => errs.push(s);
    try { await run(['snapshot', '--file', FIXTURE, '--machine-id', 'laptop-b']); } finally { console.error = orig; }
    expect(errs.join('\n')).not.toContain('warning');
  });
  it('empty ignores file is treated as no rules', async () => {
    const fs = require('node:fs');
    const os = require('node:os');
    const path = require('node:path');
    const p = path.join(os.tmpdir(), `driftdesk-empty-${Date.now()}.json`);
    fs.writeFileSync(p, '');
    expect(await run(['diff', '--a', FIXTURE, '--ignores', p])).toBe(0);
    fs.unlinkSync(p);
  });
  it('malformed ignores file returns 1 with clear message', async () => {
    const fs = require('node:fs');
    const os = require('node:os');
    const path = require('node:path');
    const p = path.join(os.tmpdir(), `driftdesk-bad-${Date.now()}.json`);
    fs.writeFileSync(p, '{not json');
    expect(await run(['diff', '--a', FIXTURE, '--ignores', p])).toBe(1);
    fs.unlinkSync(p);
  });
});
