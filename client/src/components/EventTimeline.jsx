import dayjs from 'dayjs';
import { Empty, Timeline, Typography } from 'antd';
import { stageLabel, statusLabel } from '../constants/labels.js';

function dotColor(event) {
  if (event.type === 'STAGE_CHANGED') return event.to === 'ACTIVE' ? 'green' : 'blue';
  if (event.to === 'NEEDS_RESUBMISSION') return 'orange';
  return 'gray';
}

function describe(event) {
  const label = event.type === 'STAGE_CHANGED' ? stageLabel : statusLabel;
  const kind = event.type === 'STAGE_CHANGED' ? 'Stage' : 'Status';
  if (event.from == null) return `Created · ${kind}: ${label(event.to)}`;
  return `${kind}: ${label(event.from)} → ${label(event.to)}`;
}

/** Lịch sử vendor, mới nhất ở trên (server đã sắp xếp). */
export default function EventTimeline({ events }) {
  if (!events?.length) return <Empty description="No history yet" image={Empty.PRESENTED_IMAGE_SIMPLE} />;

  return (
    <Timeline
      items={events.map((e) => ({
        key: e.id,
        color: dotColor(e),
        children: (
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {dayjs(e.changedAt).format('D MMM YYYY HH:mm')} · {e.changedBy?.name}
            </Typography.Text>
            <div>{describe(e)}</div>
            {e.note && <Typography.Paragraph className="event-note">“{e.note}”</Typography.Paragraph>}
          </div>
        ),
      }))}
    />
  );
}
