import { describe, expect, it } from 'vitest';
import {
  allowedStages,
  allowedStatuses,
  assertCanChangeStage,
  assertCanChangeStatus,
  blockedStages,
} from '../../domain/vendorWorkflow.js';

const vendor = (stage, status = 'IN_PROGRESS') => ({ stage, status });

function codeOf(fn) {
  try {
    fn();
    return null;
  } catch (err) {
    return err.code;
  }
}

describe('stage transitions', () => {
  it.each([
    ['CONTRACT_SENT', 'CONTRACT_SIGNED'],
    ['CONTRACT_SIGNED', 'KYC_DOCS_RECEIVED'],
    ['KYC_DOCS_RECEIVED', 'KYC_VERIFIED'],
    ['KYC_VERIFIED', 'ACTIVE'],
  ])('allows %s → %s', (from, to) => {
    expect(() => assertCanChangeStage(vendor(from), to, null)).not.toThrow();
  });

  it('rejects skipping a stage', () => {
    expect(codeOf(() => assertCanChangeStage(vendor('CONTRACT_SENT'), 'KYC_DOCS_RECEIVED'))).toBe('INVALID_TRANSITION');
    expect(codeOf(() => assertCanChangeStage(vendor('CONTRACT_SIGNED'), 'ACTIVE'))).toBe('INVALID_TRANSITION');
  });

  it('rejects moving to the current stage', () => {
    expect(codeOf(() => assertCanChangeStage(vendor('CONTRACT_SIGNED'), 'CONTRACT_SIGNED'))).toBe('INVALID_TRANSITION');
  });

  it('rejects any move out of ACTIVE', () => {
    expect(codeOf(() => assertCanChangeStage(vendor('ACTIVE'), 'KYC_VERIFIED', 'oops'))).toBe('INVALID_TRANSITION');
    expect(allowedStages(vendor('ACTIVE'))).toEqual([]);
  });

  it('rejects moving back except KYC_VERIFIED → KYC_DOCS_RECEIVED', () => {
    expect(codeOf(() => assertCanChangeStage(vendor('CONTRACT_SIGNED'), 'CONTRACT_SENT', 'x'))).toBe('INVALID_TRANSITION');
    expect(codeOf(() => assertCanChangeStage(vendor('KYC_DOCS_RECEIVED'), 'CONTRACT_SIGNED', 'x'))).toBe('INVALID_TRANSITION');
  });

  it('requires a note when moving KYC_VERIFIED back to KYC_DOCS_RECEIVED', () => {
    expect(codeOf(() => assertCanChangeStage(vendor('KYC_VERIFIED'), 'KYC_DOCS_RECEIVED', null))).toBe('NOTE_REQUIRED');
    expect(codeOf(() => assertCanChangeStage(vendor('KYC_VERIFIED'), 'KYC_DOCS_RECEIVED', '   '))).toBe('NOTE_REQUIRED');
    expect(() => assertCanChangeStage(vendor('KYC_VERIFIED'), 'KYC_DOCS_RECEIVED', 'Giấy tờ giả')).not.toThrow();
  });

  it('blocks KYC_VERIFIED while status is NEEDS_RESUBMISSION', () => {
    const v = vendor('KYC_DOCS_RECEIVED', 'NEEDS_RESUBMISSION');
    expect(codeOf(() => assertCanChangeStage(v, 'KYC_VERIFIED', 'ok'))).toBe('BLOCKED_BY_STATUS');
    expect(allowedStages(v)).toEqual([]);
    expect(blockedStages(v)).toEqual([expect.objectContaining({ stage: 'KYC_VERIFIED', code: 'BLOCKED_BY_STATUS' })]);
  });

  it('allows KYC_VERIFIED while WAITING_ON_VENDOR', () => {
    expect(() => assertCanChangeStage(vendor('KYC_DOCS_RECEIVED', 'WAITING_ON_VENDOR'), 'KYC_VERIFIED')).not.toThrow();
  });

  it('lists both forward and backward options from KYC_VERIFIED', () => {
    expect(allowedStages(vendor('KYC_VERIFIED'))).toEqual(['ACTIVE', 'KYC_DOCS_RECEIVED']);
  });
});

describe('status rules', () => {
  it('allows NEEDS_RESUBMISSION only in KYC_DOCS_RECEIVED', () => {
    expect(() => assertCanChangeStatus(vendor('KYC_DOCS_RECEIVED'), 'NEEDS_RESUBMISSION', 'Thiếu CCCD')).not.toThrow();
    for (const stage of ['CONTRACT_SENT', 'CONTRACT_SIGNED', 'KYC_VERIFIED']) {
      expect(codeOf(() => assertCanChangeStatus(vendor(stage), 'NEEDS_RESUBMISSION', 'x'))).toBe('INVALID_STATUS');
    }
  });

  it('requires a note for NEEDS_RESUBMISSION', () => {
    expect(codeOf(() => assertCanChangeStatus(vendor('KYC_DOCS_RECEIVED'), 'NEEDS_RESUBMISSION', null))).toBe('NOTE_REQUIRED');
    expect(codeOf(() => assertCanChangeStatus(vendor('KYC_DOCS_RECEIVED'), 'NEEDS_RESUBMISSION', ''))).toBe('NOTE_REQUIRED');
  });

  it('does not require a note for other statuses', () => {
    expect(() => assertCanChangeStatus(vendor('CONTRACT_SENT'), 'WAITING_ON_VENDOR', null)).not.toThrow();
    expect(() => assertCanChangeStatus(vendor('KYC_DOCS_RECEIVED', 'NEEDS_RESUBMISSION'), 'IN_PROGRESS', null)).not.toThrow();
  });

  it('rejects any status change when ACTIVE', () => {
    expect(codeOf(() => assertCanChangeStatus(vendor('ACTIVE'), 'WAITING_ON_VENDOR'))).toBe('INVALID_STATUS');
    expect(allowedStatuses(vendor('ACTIVE'))).toEqual([]);
  });

  it('rejects changing to the current status', () => {
    expect(codeOf(() => assertCanChangeStatus(vendor('CONTRACT_SENT'), 'IN_PROGRESS'))).toBe('INVALID_STATUS');
  });

  it('computes allowed statuses excluding the current one', () => {
    expect(allowedStatuses(vendor('KYC_DOCS_RECEIVED'))).toEqual(['WAITING_ON_VENDOR', 'NEEDS_RESUBMISSION']);
    expect(allowedStatuses(vendor('CONTRACT_SIGNED', 'WAITING_ON_VENDOR'))).toEqual(['IN_PROGRESS']);
  });
});
