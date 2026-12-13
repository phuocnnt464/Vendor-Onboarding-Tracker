import { describe, expect, it } from 'vitest';
import { daysInStage, isStuck } from '../../domain/stuck.js';

const NOW = new Date('2026-08-10T09:00:00.000Z');
const daysAgo = (days, extraMs = 0) => new Date(NOW.getTime() - days * 86400000 - extraMs).toISOString();

describe('daysInStage', () => {
  it('counts whole days only', () => {
    expect(daysInStage({ stageEnteredAt: daysAgo(0) }, NOW)).toBe(0);
    expect(daysInStage({ stageEnteredAt: daysAgo(6, 23 * 3600000) }, NOW)).toBe(6);
    expect(daysInStage({ stageEnteredAt: daysAgo(7) }, NOW)).toBe(7);
  });

  it('never returns a negative number', () => {
    expect(daysInStage({ stageEnteredAt: '2026-08-11T00:00:00.000Z' }, NOW)).toBe(0);
  });
});

describe('isStuck', () => {
  it('is not stuck at exactly 7 days', () => {
    expect(isStuck({ stage: 'CONTRACT_SENT', stageEnteredAt: daysAgo(7) }, NOW, 7)).toBe(false);
  });

  it('is not stuck at 7 days and 23 hours', () => {
    expect(isStuck({ stage: 'CONTRACT_SENT', stageEnteredAt: daysAgo(7, 23 * 3600000) }, NOW, 7)).toBe(false);
  });

  it('is stuck from day 8', () => {
    expect(isStuck({ stage: 'KYC_DOCS_RECEIVED', stageEnteredAt: daysAgo(8) }, NOW, 7)).toBe(true);
  });

  it('is never stuck when ACTIVE', () => {
    expect(isStuck({ stage: 'ACTIVE', stageEnteredAt: daysAgo(100) }, NOW, 7)).toBe(false);
  });

  it('uses 7 days as the default threshold', () => {
    expect(isStuck({ stage: 'KYC_VERIFIED', stageEnteredAt: daysAgo(8) }, NOW)).toBe(true);
    expect(isStuck({ stage: 'KYC_VERIFIED', stageEnteredAt: daysAgo(7) }, NOW)).toBe(false);
  });
});
