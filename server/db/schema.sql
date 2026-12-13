-- Vendor Onboarding Tracker schema

CREATE TABLE IF NOT EXISTS users (
  id        INTEGER PRIMARY KEY,
  username  TEXT NOT NULL UNIQUE,
  name      TEXT NOT NULL,
  password  TEXT NOT NULL              -- mock: chưa hash, xem README "Đánh đổi"
);

CREATE TABLE IF NOT EXISTS vendors (
  id                INTEGER PRIMARY KEY,
  name              TEXT NOT NULL,
  region            TEXT NOT NULL,
  coordinator_id    INTEGER NOT NULL REFERENCES users(id),
  stage             TEXT NOT NULL CHECK (stage IN
                      ('CONTRACT_SENT','CONTRACT_SIGNED','KYC_DOCS_RECEIVED','KYC_VERIFIED','ACTIVE')),
  status            TEXT NOT NULL DEFAULT 'IN_PROGRESS' CHECK (status IN
                      ('IN_PROGRESS','WAITING_ON_VENDOR','NEEDS_RESUBMISSION')),
  stage_entered_at  TEXT NOT NULL,      -- ISO 8601 UTC
  version           INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS vendor_events (
  id          INTEGER PRIMARY KEY,
  vendor_id   INTEGER NOT NULL REFERENCES vendors(id),
  event_type  TEXT NOT NULL CHECK (event_type IN ('STAGE_CHANGED','STATUS_CHANGED')),
  from_value  TEXT,                     -- NULL cho event đầu tiên (tạo vendor)
  to_value    TEXT NOT NULL,
  changed_by  INTEGER NOT NULL REFERENCES users(id),
  changed_at  TEXT NOT NULL,
  note        TEXT
);

CREATE INDEX IF NOT EXISTS idx_events_vendor ON vendor_events(vendor_id, changed_at);

-- Lịch sử bất biến: chặn sửa/xoá event ở tầng database.
CREATE TRIGGER IF NOT EXISTS vendor_events_no_update
BEFORE UPDATE ON vendor_events
BEGIN
  SELECT RAISE(ABORT, 'vendor_events is append-only');
END;

CREATE TRIGGER IF NOT EXISTS vendor_events_no_delete
BEFORE DELETE ON vendor_events
BEGIN
  SELECT RAISE(ABORT, 'vendor_events is append-only');
END;
