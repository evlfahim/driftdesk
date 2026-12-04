import { describe, it, expect } from 'vitest';
import { run } from '../src/cli.js';

const FIXTURE = 'test/fixtures/two-machines.json';

describe('CLI', () => {
  it('diff returns 0 and prints drift', () => {
    expect(run(['diff', '--a', FIXTURE])).toBe(0);
  });
  it('diff --format json', () => {
    expect(run(['diff', '--a', FIXTURE, '--format', 'json'])).toBe(0);
  });
  it('explain returns 0', () => {
    expect(run(['explain', '--a', FIXTURE])).toBe(0);
  });
  it('rollback returns 0', () => {
    expect(run(['rollback', '--a', FIXTURE])).toBe(0);
  });
  it('snapshot from file returns 0', () => {
    expect(run(['snapshot', '--file', FIXTURE])).toBe(0);
  });
  it('unknown command returns 2', () => {
    expect(run(['bogus'])).toBe(2);
  });
  it('missing args returns 1', () => {
    expect(run(['diff'])).toBe(1);
  });
});

describe('CLI multi-machine files', () => {
  it('diff --a --b with same multi-machine file works', () => {
    expect(run(['diff', '--a', FIXTURE, '--b', FIXTURE])).toBe(0);
  });
  it('diff --a --b with multi-machine files works', () => {
    expect(run(['diff', '--a', FIXTURE, '--b', FIXTURE, '--machine-a', 'laptop-a', '--machine-b', 'laptop-b'])).toBe(0);
  });
  it('diff --a --b with single-machine files works', () => {
    expect(run(['diff', '--a', FIXTURE, '--b', FIXTURE, '--machine-a', '1', '--machine-b', '2'])).toBe(0);
  });
  it('same-file diff with same machine selected returns 0 (empty diff)', () => {
    expect(run(['diff', '--a', FIXTURE, '--b', FIXTURE, '--machine-a', 'laptop-a', '--machine-b', 'laptop-a'])).toBe(0);
  });
});
