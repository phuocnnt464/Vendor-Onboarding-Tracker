// Model vendor_events: chỉ có insert và đọc. Không có update/delete (append-only).

const toEvent = (row) => ({
  id: row.id,
  type: row.event_type,
  from: row.from_value,
  to: row.to_value,
  changedBy: { id: row.changed_by, name: row.changed_by_name },
  changedAt: row.changed_at,
  note: row.note,
});

export function createVendorEventModel(db) {
  const insert = db.prepare(`
    INSERT INTO vendor_events (vendor_id, event_type, from_value, to_value, changed_by, changed_at, note)
    VALUES (@vendorId, @type, @from, @to, @changedBy, @changedAt, @note)
  `);
  const byVendor = db.prepare(`
    SELECT e.*, u.name AS changed_by_name
    FROM vendor_events e
    JOIN users u ON u.id = e.changed_by
    WHERE e.vendor_id = ?
    ORDER BY e.changed_at DESC, e.id DESC
  `);

  return {
    insertEvent({ vendorId, type, from = null, to, changedBy, changedAt, note = null }) {
      return insert.run({ vendorId, type, from, to, changedBy, changedAt, note }).lastInsertRowid;
    },
    findByVendorId(vendorId) {
      return byVendor.all(vendorId).map(toEvent);
    },
  };
}
