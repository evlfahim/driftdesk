import { describe, it, expect } from 'vitest';
import { VERSION } from '../src/core/index';
describe('driftdesk-core', () => {
    it('exposes a version', () => {
        expect(VERSION).toBe('0.1.0');
    });
});
