// Ánh xạ enum → nhãn và màu. Thêm stage mới chỉ cần sửa file này.

export const STAGE_ORDER = [
  'CONTRACT_SENT',
  'CONTRACT_SIGNED',
  'KYC_DOCS_RECEIVED',
  'KYC_VERIFIED',
  'ACTIVE',
];

export const STAGES = {
  CONTRACT_SENT: { label: 'Contract Sent', color: 'default' },
  CONTRACT_SIGNED: { label: 'Contract Signed', color: 'blue' },
  KYC_DOCS_RECEIVED: { label: 'KYC Docs Received', color: 'cyan' },
  KYC_VERIFIED: { label: 'KYC Verified', color: 'geekblue' },
  ACTIVE: { label: 'Active', color: 'green' },
};

export const STATUSES = {
  IN_PROGRESS: { label: 'In progress', color: null },
  WAITING_ON_VENDOR: { label: 'Waiting on vendor', color: 'gold' },
  NEEDS_RESUBMISSION: { label: 'Needs resubmission', color: 'orange' },
};

export const stageLabel = (s) => STAGES[s]?.label ?? s;
export const statusLabel = (s) => STATUSES[s]?.label ?? s;

export const isBackward = (from, to) => STAGE_ORDER.indexOf(to) < STAGE_ORDER.indexOf(from);
