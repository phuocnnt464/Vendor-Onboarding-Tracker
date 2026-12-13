import { Button, Empty, Grid, Table, Typography } from 'antd';
import { STAGE_ORDER, stageLabel } from '../constants/labels.js';
import { DaysInStage, StageTag, StatusTag } from './VendorTags.jsx';

// Khoá sắp xếp "In stage": stuck lên đầu (lâu nhất trước), Active cuối cùng.
const inStageKey = (v) => (v.isStuck ? 100000 + v.daysInStage : v.stage === 'ACTIVE' ? -1 : v.daysInStage);

const uniq = (arr) => [...new Set(arr)].sort();

export default function VendorTable({ vendors, allVendors, loading, filters, onFiltersChange, onClearFilters, onOpen }) {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const columns = [
    {
      title: 'Vendor',
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (name) => <Typography.Text strong>{name}</Typography.Text>,
    },
    !isMobile && {
      title: 'Region',
      dataIndex: 'region',
      key: 'region',
      filters: uniq(allVendors.map((v) => v.region)).map((r) => ({ text: r, value: r })),
      filteredValue: filters.regions.length ? filters.regions : null,
      render: (r) => <Typography.Text type="secondary">{r}</Typography.Text>,
    },
    {
      title: 'Stage',
      dataIndex: 'stage',
      key: 'stage',
      filters: STAGE_ORDER.map((s) => ({ text: stageLabel(s), value: s })),
      filteredValue: filters.stages.length ? filters.stages : null,
      sorter: (a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage),
      render: (stage) => <StageTag stage={stage} />,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => <StatusTag status={status} />,
    },
    {
      title: 'In stage',
      key: 'inStage',
      defaultSortOrder: 'descend',
      sorter: (a, b) => inStageKey(a) - inStageKey(b),
      sortDirections: ['descend', 'ascend', 'descend'],
      render: (_, v) => <DaysInStage vendor={v} />,
    },
    !isMobile && {
      title: 'Coordinator',
      key: 'coordinator',
      dataIndex: ['coordinator', 'name'],
      filters: uniq(allVendors.map((v) => v.coordinator.name)).map((n) => ({ text: n, value: n })),
      filteredValue: filters.coordinators.length ? filters.coordinators : null,
    },
  ].filter(Boolean);

  // Lọc thực hiện ở VendorsPage; Table chỉ phản ánh state để header filter và toolbar luôn đồng bộ.
  function handleChange(_pagination, tableFilters) {
    onFiltersChange({
      ...filters,
      stages: tableFilters.stage ?? [],
      regions: tableFilters.region ?? (isMobile ? filters.regions : []),
      coordinators: tableFilters.coordinator ?? (isMobile ? filters.coordinators : []),
    });
  }

  return (
    <Table
      rowKey="id"
      size="middle"
      columns={columns}
      dataSource={vendors}
      loading={loading}
      pagination={false}
      scroll={isMobile ? { x: 800 } : undefined}
      onChange={handleChange}
      rowClassName={(v) => `vendor-row${v.isStuck ? ' vendor-row-stuck' : ''}`}
      onRow={(v) => ({
        onClick: () => onOpen(v.id),
        onKeyDown: (e) => {
          if (e.key === 'Enter') onOpen(v.id);
        },
        tabIndex: 0,
        'aria-label': `Open ${v.name}`,
      })}
      locale={{
        emptyText: (
          <Empty description="No vendors match your filters" image={Empty.PRESENTED_IMAGE_SIMPLE}>
            <Button onClick={onClearFilters}>Clear filters</Button>
          </Empty>
        ),
      }}
    />
  );
}
