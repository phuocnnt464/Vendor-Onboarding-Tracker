import { Card, Col, Row, Statistic } from 'antd';

function SummaryCard({ title, value, color, onClick, selected }) {
  const clickable = Boolean(onClick);
  return (
    <Card
      size="small"
      className={`summary-card${clickable ? ' clickable' : ''}${selected ? ' selected' : ''}`}
      hoverable={clickable}
      onClick={onClick}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      aria-pressed={clickable ? selected : undefined}
      onKeyDown={(e) => {
        if (clickable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <Statistic title={title} value={value} valueStyle={color ? { color } : undefined} />
    </Card>
  );
}

export default function SummaryBar({ vendors, filters, onToggleStuck, onToggleNeedsResubmission }) {
  const total = vendors.length;
  const stuck = vendors.filter((v) => v.isStuck).length;
  const needsResub = vendors.filter((v) => v.status === 'NEEDS_RESUBMISSION').length;
  const active = vendors.filter((v) => v.stage === 'ACTIVE').length;

  return (
    <Row gutter={[12, 12]}>
      <Col xs={12} md={6}>
        <SummaryCard title="Total" value={total} />
      </Col>
      <Col xs={12} md={6}>
        <SummaryCard
          title="Stuck"
          value={stuck}
          color={stuck ? '#d92d20' : undefined}
          onClick={onToggleStuck}
          selected={filters.stuckOnly}
        />
      </Col>
      <Col xs={12} md={6}>
        <SummaryCard
          title="Needs resubmission"
          value={needsResub}
          color={needsResub ? '#dc6803' : undefined}
          onClick={onToggleNeedsResubmission}
          selected={filters.needsResubmission}
        />
      </Col>
      <Col xs={12} md={6}>
        <SummaryCard title="Active" value={active} color={active ? '#079455' : undefined} />
      </Col>
    </Row>
  );
}
