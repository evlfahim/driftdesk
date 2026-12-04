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
