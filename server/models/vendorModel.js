// Model vendor: truy vấn bảng vendors, chuyển snake_case → camelCase.

const SELECT_WITH_COORDINATOR = `
  SELECT v.*, u.name AS coordinator_name
  FROM vendors v
  JOIN users u ON u.id = v.coordinator_id
`;

const toVendor = (row) =>
  row
    ? {
        id: row.id,
        name: row.name,
        region: row.region,
        coordinator: { id: row.coordinator_id, name: row.coordinator_name },
        stage: row.stage,
        status: row.status,
        stageEnteredAt: row.stage_entered_at,
        version: row.version,
      }
    : null;

export function createVendorModel(db) {
  const all = db.prepare(`${SELECT_WITH_COORDINATOR} ORDER BY v.id`);
  const byId = db.prepare(`${SELECT_WITH_COORDINATOR} WHERE v.id = ?`);
  const updateStage = db.prepare(`
    UPDATE vendors
    SET stage = @stage, status = 'IN_PROGRESS', stage_entered_at = @stageEnteredAt, version = version + 1
    WHERE id = @id AND version = @expectedVersion
  `);
  const updateStatus = db.prepare(`
    UPDATE vendors
    SET status = @status, version = version + 1
    WHERE id = @id AND version = @expectedVersion
  `);

  return {
    findAllWithCoordinator() {
      return all.all().map(toVendor);
    },
    findById(id) {
      return toVendor(byId.get(id));
    },
    /** Trả số dòng bị ảnh hưởng; 0 nghĩa là version đã đổi. */
    updateStageIfVersion({ id, stage, stageEnteredAt, expectedVersion }) {
      return updateStage.run({ id, stage, stageEnteredAt, expectedVersion }).changes;
    },
    updateStatusIfVersion({ id, status, expectedVersion }) {
      return updateStatus.run({ id, status, expectedVersion }).changes;
    },
  };
}
