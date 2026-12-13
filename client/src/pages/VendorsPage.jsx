import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as AntApp, Button, Card, Result, Space, Typography } from 'antd';
import { api } from '../api/client.js';
import { stageLabel, statusLabel } from '../constants/labels.js';
import AppHeader from '../components/AppHeader.jsx';
import SummaryBar from '../components/SummaryBar.jsx';
import Toolbar from '../components/Toolbar.jsx';
import VendorTable from '../components/VendorTable.jsx';
import VendorDrawer from '../components/VendorDrawer.jsx';
import ChangeStageModal from '../components/ChangeStageModal.jsx';
import ChangeStatusModal from '../components/ChangeStatusModal.jsx';

const EMPTY_FILTERS = {
  search: '',
  stages: [],
  coordinators: [],
  regions: [],
  stuckOnly: false,
  needsResubmission: false,
};

function applyFilters(vendors, f) {
  const q = f.search.trim().toLowerCase();
  return vendors.filter(
    (v) =>
      (!q || v.name.toLowerCase().includes(q)) &&
      (!f.stages.length || f.stages.includes(v.stage)) &&
      (!f.coordinators.length || f.coordinators.includes(v.coordinator.name)) &&
      (!f.regions.length || f.regions.includes(v.region)) &&
      (!f.stuckOnly || v.isStuck) &&
      (!f.needsResubmission || v.status === 'NEEDS_RESUBMISSION'),
  );
}

export default function VendorsPage() {
  const { message } = AntApp.useApp();

  const [data, setData] = useState(null); // { now, stuckThresholdDays, vendors }
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  const [selectedId, setSelectedId] = useState(null);
  const [events, setEvents] = useState(null);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState(false);
  const [modal, setModal] = useState(null); // 'stage' | 'status' | null

  const eventsRequest = useRef(0);
  const selectedRef = useRef(null);
  selectedRef.current = selectedId;
  const hasDataRef = useRef(false);
  hasDataRef.current = data !== null;

  const vendors = data?.vendors ?? [];
  const selectedVendor = vendors.find((v) => v.id === selectedId) ?? null;
  const filtered = useMemo(() => applyFilters(vendors, filters), [vendors, filters]);
  const coordinators = useMemo(() => [...new Set(vendors.map((v) => v.coordinator.name))].sort(), [vendors]);

  const loadVendors = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setReloading(true);
      try {
        const res = await api.listVendors();
        setData(res);
        setLoadError(null);
      } catch (err) {
        if (err.status === 401) return;
        if (hasDataRef.current) message.error(err.message);
        else setLoadError(err);
      } finally {
        setLoading(false);
        setReloading(false);
      }
    },
    [message],
  );

  const loadEvents = useCallback(async (vendorId, { keep = false } = {}) => {
    if (!vendorId) return;
    const reqId = ++eventsRequest.current;
    if (!keep) setEvents(null);
    setEventsLoading(true);
    setEventsError(false);
    try {
      const res = await api.getEvents(vendorId);
      if (reqId === eventsRequest.current) setEvents(res.events);
    } catch (err) {
      if (reqId === eventsRequest.current && err.status !== 401) setEventsError(true);
    } finally {
      if (reqId === eventsRequest.current) setEventsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVendors();
  }, [loadVendors]);

  // Tải lại khi quay lại tab để danh sách không cũ quá lâu.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        loadVendors({ silent: true });
        if (selectedRef.current) loadEvents(selectedRef.current, { keep: true });
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [loadVendors, loadEvents]);

  function openVendor(id) {
    setSelectedId(id);
    loadEvents(id);
  }

  function reloadAll() {
    loadVendors({ silent: true });
    if (selectedId) loadEvents(selectedId, { keep: true });
  }

  function replaceVendor(updated) {
    setData((prev) =>
      prev ? { ...prev, vendors: prev.vendors.map((v) => (v.id === updated.id ? updated : v)) } : prev,
    );
  }

  /**
   * Chạy một thao tác ghi. 409 được xử lý ở đây (thông báo, đóng modal, tải lại);
   * lỗi khác ném lại để modal hiển thị và giữ nguyên dữ liệu đã nhập.
   */
  async function runWrite(action, successText) {
    try {
      const updated = await action();
      replaceVendor(updated);
      setModal(null);
      message.success(successText(updated));
      loadEvents(updated.id, { keep: true });
      loadVendors({ silent: true });
    } catch (err) {
      if (err.status === 409) {
        message.warning('Someone else just updated this vendor. Data refreshed.');
        setModal(null);
        reloadAll();
        return;
      }
      if (err.status === 401) return;
      throw err;
    }
  }

  const submitStage = ({ toStage, note }) =>
    runWrite(
      () => api.changeStage(selectedVendor.id, { toStage, note, expectedVersion: selectedVendor.version }),
      (v) => `${v.name} moved to ${stageLabel(v.stage)}`,
    );

  const submitStatus = ({ toStatus, note }) =>
    runWrite(
      () => api.changeStatus(selectedVendor.id, { toStatus, note, expectedVersion: selectedVendor.version }),
      (v) => `${v.name} status set to ${statusLabel(v.status)}`,
    );

  return (
    <div>
      <AppHeader now={data?.now} />
      <main className="app-content">
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <div>
            <Typography.Title level={4} style={{ margin: 0 }}>
              Vendors
            </Typography.Title>
            <Typography.Text type="secondary">
              Vendors in a stage for more than {data?.stuckThresholdDays ?? 7} days are marked as stuck.
            </Typography.Text>
          </div>

          {loadError && !data ? (
            <Card>
              <Result
                status="warning"
                title="Could not load vendors"
                subTitle={loadError.message}
                extra={
                  <Button
                    type="primary"
                    onClick={() => {
                      setLoading(true);
                      loadVendors();
                    }}
                  >
                    Try again
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
              <SummaryBar
                vendors={vendors}
                filters={filters}
                onToggleStuck={() => setFilters((f) => ({ ...f, stuckOnly: !f.stuckOnly }))}
                onToggleNeedsResubmission={() =>
                  setFilters((f) => ({ ...f, needsResubmission: !f.needsResubmission }))
                }
              />
              <Card styles={{ body: { padding: 0 } }}>
                <div style={{ padding: 12, borderBottom: '1px solid #f0f0f0' }}>
                  <Toolbar
                    filters={filters}
                    onChange={setFilters}
                    coordinators={coordinators}
                    onReload={reloadAll}
                    reloading={reloading}
                  />
                </div>
                <VendorTable
                  vendors={filtered}
                  allVendors={vendors}
                  loading={loading}
                  filters={filters}
                  onFiltersChange={setFilters}
                  onClearFilters={() => setFilters(EMPTY_FILTERS)}
                  onOpen={openVendor}
                />
              </Card>
            </>
          )}
        </Space>
      </main>

      <VendorDrawer
        open={selectedId !== null}
        vendor={selectedVendor}
        onClose={() => {
          setSelectedId(null);
          setModal(null);
        }}
        events={events}
        eventsLoading={eventsLoading}
        eventsError={eventsError}
        onRetryEvents={() => loadEvents(selectedId)}
        onChangeStage={() => setModal('stage')}
        onChangeStatus={() => setModal('status')}
      />

      <ChangeStageModal
        open={modal === 'stage'}
        vendor={selectedVendor}
        onCancel={() => setModal(null)}
        onSubmit={submitStage}
      />
      <ChangeStatusModal
        open={modal === 'status'}
        vendor={selectedVendor}
        onCancel={() => setModal(null)}
        onSubmit={submitStatus}
      />
    </div>
  );
}
