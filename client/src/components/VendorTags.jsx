import dayjs from 'dayjs';
import { Tag, Tooltip, Typography } from 'antd';
import { ClockCircleOutlined, ExclamationCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { STAGES, STATUSES } from '../constants/labels.js';

export function StageTag({ stage }) {
  const s = STAGES[stage] ?? { label: stage, color: 'default' };
  return (
    <Tag color={s.color} style={{ marginInlineEnd: 0 }}>
      {s.label}
    </Tag>
  );
}

const STATUS_ICONS = {
  WAITING_ON_VENDOR: <ClockCircleOutlined />,
  NEEDS_RESUBMISSION: <ExclamationCircleOutlined />,
};

/** IN_PROGRESS là mặc định nên không hiện tag để giảm nhiễu. */
export function StatusTag({ status }) {
  if (!status || status === 'IN_PROGRESS') return null;
  const s = STATUSES[status];
  return (
    <Tag color={s?.color} icon={STATUS_ICONS[status]} style={{ marginInlineEnd: 0 }}>
      {s?.label ?? status}
    </Tag>
  );
}

export function StuckTag({ days, long = false }) {
  return (
    <Tag color="red" icon={<WarningOutlined />} style={{ marginInlineEnd: 0 }}>
      {long ? `Stuck · ${days} days in this stage` : `Stuck · ${days}d`}
    </Tag>
  );
}

export function DaysInStage({ vendor }) {
  if (vendor.stage === 'ACTIVE') {
    return <Typography.Text type="secondary">—</Typography.Text>;
  }
  const since = `In stage since ${dayjs(vendor.stageEnteredAt).format('D MMM YYYY HH:mm')}`;
  return (
    <Tooltip title={since}>
      <span>
        {vendor.isStuck ? (
          <StuckTag days={vendor.daysInStage} />
        ) : (
          `${vendor.daysInStage} ${vendor.daysInStage === 1 ? 'day' : 'days'}`
        )}
      </span>
    </Tooltip>
  );
}
