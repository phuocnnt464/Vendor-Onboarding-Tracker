import dayjs from 'dayjs';
import { Alert, Button, Descriptions, Divider, Drawer, Grid, Result, Skeleton, Space, Tooltip, Typography } from 'antd';
import { stageLabel } from '../constants/labels.js';
import EventTimeline from './EventTimeline.jsx';
import { StageTag, StatusTag, StuckTag } from './VendorTags.jsx';

export default function VendorDrawer({
  vendor,
  open,
  onClose,
  events,
  eventsLoading,
  eventsError,
  onRetryEvents,
  onChangeStage,
  onChangeStatus,
}) {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const stageDisabled = !vendor?.allowedStages?.length;
  const statusDisabled = !vendor?.allowedStatuses?.length;
  const stageDisabledReason =
    vendor?.stage === 'ACTIVE'
      ? 'Active is the final stage.'
      : vendor?.blockedStages?.[0]?.reason ?? 'No stage change available.';

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={isMobile ? '100%' : 440}
      placement="right"
      destroyOnClose={false}
      title={
        vendor && (
          <div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>{vendor.name}</div>
            <Space size={6} wrap style={{ marginTop: 6 }}>
              <StageTag stage={vendor.stage} />
              <StatusTag status={vendor.status} />
            </Space>
            {vendor.isStuck && (
              <div style={{ marginTop: 6 }}>
                <StuckTag days={vendor.daysInStage} long />
              </div>
            )}
          </div>
        )
      }
    >
      {!vendor ? (
        <Result status="404" title="Vendor not found" subTitle="It may have been removed. Try reloading." />
      ) : (
        <>
          <Descriptions column={1} size="small" colon={false} labelStyle={{ width: 130 }}>
            <Descriptions.Item label="Region">{vendor.region}</Descriptions.Item>
            <Descriptions.Item label="Coordinator">{vendor.coordinator?.name}</Descriptions.Item>
            <Descriptions.Item label="In stage since">
              <Space size={4} wrap>
                {dayjs(vendor.stageEnteredAt).format('D MMM YYYY')}
                {vendor.stage !== 'ACTIVE' && (
                  <Typography.Text type="secondary">
                    ({vendor.daysInStage} {vendor.daysInStage === 1 ? 'day' : 'days'})
                  </Typography.Text>
                )}
              </Space>
            </Descriptions.Item>
          </Descriptions>

          <Divider style={{ margin: '16px 0' }} />

          <Space wrap>
            <Tooltip title={stageDisabled ? stageDisabledReason : null}>
              <Button type="primary" onClick={onChangeStage} disabled={stageDisabled}>
                Change stage
              </Button>
            </Tooltip>
            <Tooltip title={statusDisabled ? 'Status cannot be changed once the vendor is Active.' : null}>
              <Button onClick={onChangeStatus} disabled={statusDisabled}>
                Change status
              </Button>
            </Tooltip>
          </Space>

          {vendor.blockedStages?.map((b) => (
            <Alert
              key={b.stage}
              type="info"
              showIcon
              style={{ marginTop: 12 }}
              message={`Cannot move to ${stageLabel(b.stage)}`}
              description={`${b.reason} Change the status back to In progress once the vendor resends them.`}
            />
          ))}

          <Divider style={{ margin: '16px 0' }} />

          <Typography.Title level={5} style={{ marginTop: 0 }}>
            History
          </Typography.Title>
          {eventsError ? (
            <Alert
              type="warning"
              showIcon
              message="Could not load history"
              action={
                <Button size="small" onClick={onRetryEvents}>
                  Try again
                </Button>
              }
            />
          ) : eventsLoading && !events ? (
            <Skeleton active paragraph={{ rows: 4 }} />
          ) : (
            <EventTimeline events={events} />
          )}
        </>
      )}
    </Drawer>
  );
}
