// Luật nghiệp vụ thuần cho stage/status. Không đụng tới DB hay HTTP.

export const STAGES = [
  'CONTRACT_SENT',
  'CONTRACT_SIGNED',
  'KYC_DOCS_RECEIVED',
  'KYC_VERIFIED',
  'ACTIVE',
];

export const STATUSES = ['IN_PROGRESS', 'WAITING_ON_VENDOR', 'NEEDS_RESUBMISSION'];

/** Bảng chuyển stage hợp lệ (ARCHITECTURE 7.1). */
export const STAGE_TRANSITIONS = {
  CONTRACT_SENT: ['CONTRACT_SIGNED'],
  CONTRACT_SIGNED: ['KYC_DOCS_RECEIVED'],
  KYC_DOCS_RECEIVED: ['KYC_VERIFIED'],
  KYC_VERIFIED: ['ACTIVE', 'KYC_DOCS_RECEIVED'],
  ACTIVE: [],
};

/** Status hợp lệ ở từng stage (ARCHITECTURE 7.2). */
const STATUS_RULES = {
  IN_PROGRESS: () => true,
  WAITING_ON_VENDOR: (stage) => stage !== 'ACTIVE',
  NEEDS_RESUBMISSION: (stage) => stage === 'KYC_DOCS_RECEIVED',
};

export const ERROR_HTTP_STATUS = {
  VALIDATION_ERROR: 400,
  INVALID_TRANSITION: 400,
  INVALID_STATUS: 400,
  NOTE_REQUIRED: 400,
  BLOCKED_BY_STATUS: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  NOT_FOUND: 404,
  VERSION_CONFLICT: 409,
};

export class DomainError extends Error {
  constructor(code, message, details) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.details = details;
  }
}

const hasText = (note) => typeof note === 'string' && note.trim().length > 0;

export function isStage(value) {
  return STAGES.includes(value);
}

export function isStatus(value) {
  return STATUSES.includes(value);
}

export function isBackward(fromStage, toStage) {
  return STAGES.indexOf(toStage) < STAGES.indexOf(fromStage);
}

export function isStatusAllowedInStage(status, stage) {
  const rule = STATUS_RULES[status];
  return Boolean(rule && rule(stage));
}

const BLOCKED_KYC_MESSAGE = 'Cannot verify KYC while vendor needs to resubmit documents.';

/** Ném DomainError nếu không được chuyển `vendor` sang `toStage`. */
export function assertCanChangeStage(vendor, toStage, note) {
  if (toStage === vendor.stage) {
    throw new DomainError('INVALID_TRANSITION', `Vendor is already in ${toStage}.`);
  }
  const allowed = STAGE_TRANSITIONS[vendor.stage] ?? [];
  if (!allowed.includes(toStage)) {
    throw new DomainError(
      'INVALID_TRANSITION',
      vendor.stage === 'ACTIVE'
        ? 'Vendor is already Active; Active is the final stage.'
        : `Cannot move from ${vendor.stage} to ${toStage}.`,
      { from: vendor.stage, to: toStage, allowed },
    );
  }
  if (toStage === 'KYC_VERIFIED' && vendor.status === 'NEEDS_RESUBMISSION') {
    throw new DomainError('BLOCKED_BY_STATUS', BLOCKED_KYC_MESSAGE);
  }
  if (isBackward(vendor.stage, toStage) && !hasText(note)) {
    throw new DomainError('NOTE_REQUIRED', 'A note is required when moving back to an earlier stage.');
  }
}

/** Ném DomainError nếu không được đổi status của `vendor` sang `toStatus`. */
export function assertCanChangeStatus(vendor, toStatus, note) {
  if (vendor.stage === 'ACTIVE') {
    throw new DomainError('INVALID_STATUS', 'Status cannot be changed once the vendor is Active.');
  }
  if (toStatus === vendor.status) {
    throw new DomainError('INVALID_STATUS', `Vendor status is already ${toStatus}.`);
  }
  if (!isStatusAllowedInStage(toStatus, vendor.stage)) {
    throw new DomainError(
      'INVALID_STATUS',
      toStatus === 'NEEDS_RESUBMISSION'
        ? 'Needs resubmission is only allowed in KYC Docs Received.'
        : `Status ${toStatus} is not allowed in ${vendor.stage}.`,
    );
  }
  if (toStatus === 'NEEDS_RESUBMISSION' && !hasText(note)) {
    throw new DomainError('NOTE_REQUIRED', 'Please explain what the vendor needs to resubmit.');
  }
}

/** Stage có thể chọn ngay bây giờ (đã loại các stage bị chặn bởi status). */
export function allowedStages(vendor) {
  return (STAGE_TRANSITIONS[vendor.stage] ?? []).filter(
    (to) => !(to === 'KYC_VERIFIED' && vendor.status === 'NEEDS_RESUBMISSION'),
  );
}

/** Các stage về lý thuyết hợp lệ nhưng đang bị chặn, kèm lý do để UI hiển thị. */
export function blockedStages(vendor) {
  return (STAGE_TRANSITIONS[vendor.stage] ?? [])
    .filter((to) => to === 'KYC_VERIFIED' && vendor.status === 'NEEDS_RESUBMISSION')
    .map((stage) => ({ stage, code: 'BLOCKED_BY_STATUS', reason: BLOCKED_KYC_MESSAGE }));
}

export function allowedStatuses(vendor) {
  if (vendor.stage === 'ACTIVE') return [];
  return STATUSES.filter((s) => s !== vendor.status && isStatusAllowedInStage(s, vendor.stage));
}

/** Stage nào cần note khi chuyển tới (để UI đánh dấu trường bắt buộc). */
export function stagesRequiringNote(vendor) {
  return allowedStages(vendor).filter((to) => isBackward(vendor.stage, to));
}
