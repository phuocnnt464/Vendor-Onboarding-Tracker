import { Button, Checkbox, Flex, Input, Select, Tag, Tooltip } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { STAGE_ORDER, stageLabel } from '../constants/labels.js';

export default function Toolbar({ filters, onChange, coordinators, onReload, reloading }) {
  const set = (patch) => onChange({ ...filters, ...patch });

  return (
    <Flex gap={8} wrap="wrap" align="center">
      <Input.Search
        placeholder="Search vendor"
        allowClear
        value={filters.search}
        onChange={(e) => set({ search: e.target.value })}
        style={{ width: 220 }}
        aria-label="Search vendor"
      />
      <Select
        mode="multiple"
        allowClear
        placeholder="Stage"
        value={filters.stages}
        onChange={(stages) => set({ stages })}
        options={STAGE_ORDER.map((s) => ({ value: s, label: stageLabel(s) }))}
        style={{ minWidth: 180 }}
        maxTagCount="responsive"
        aria-label="Filter by stage"
      />
      <Select
        mode="multiple"
        allowClear
        placeholder="Coordinator"
        value={filters.coordinators}
        onChange={(cs) => set({ coordinators: cs })}
        options={coordinators.map((c) => ({ value: c, label: c }))}
        style={{ minWidth: 160 }}
        maxTagCount="responsive"
        aria-label="Filter by coordinator"
      />
      <Checkbox checked={filters.stuckOnly} onChange={(e) => set({ stuckOnly: e.target.checked })}>
        Stuck only
      </Checkbox>
      {filters.needsResubmission && (
        <Tag color="orange" closable onClose={() => set({ needsResubmission: false })}>
          Needs resubmission
        </Tag>
      )}
      <Tooltip title="Reload">
        <Button icon={<ReloadOutlined spin={reloading} />} onClick={onReload} aria-label="Reload" />
      </Tooltip>
    </Flex>
  );
}
