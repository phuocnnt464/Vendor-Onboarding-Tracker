import { DomainError, isStage, isStatus } from '../domain/vendorWorkflow.js';

const validation = (message, details) => new DomainError('VALIDATION_ERROR', message, details);

function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new DomainError('NOT_FOUND', `Vendor ${raw} not found.`);
  return id;
}

function parseExpectedVersion(value) {
  if (!Number.isInteger(value) || value <= 0) {
    throw validation('expectedVersion must be a positive integer.');
  }
  return value;
}

function parseNote(value, maxLength) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw validation('note must be a string.');
  const note = value.trim();
  if (note.length > maxLength) throw validation(`note must be at most ${maxLength} characters.`);
  return note || null;
}

export function createVendorController({ vendorService, noteMaxLength }) {
  return {
    list(_req, res) {
      res.json(vendorService.listVendors());
    },

    events(req, res) {
      res.json(vendorService.getEvents(parseId(req.params.id)));
    },

    // Người thực hiện luôn lấy từ req.user (token); mọi trường changedBy trong body bị bỏ qua.
    changeStage(req, res) {
      const id = parseId(req.params.id);
      const { toStage, expectedVersion, note } = req.body ?? {};
      if (!isStage(toStage)) throw validation('toStage is missing or not a valid stage.', { field: 'toStage' });
      const vendor = vendorService.changeStage(
        id,
        toStage,
        parseExpectedVersion(expectedVersion),
        parseNote(note, noteMaxLength),
        req.user,
      );
      res.json(vendor);
    },

    changeStatus(req, res) {
      const id = parseId(req.params.id);
      const { toStatus, expectedVersion, note } = req.body ?? {};
      if (!isStatus(toStatus)) throw validation('toStatus is missing or not a valid status.', { field: 'toStatus' });
      const vendor = vendorService.changeStatus(
        id,
        toStatus,
        parseExpectedVersion(expectedVersion),
        parseNote(note, noteMaxLength),
        req.user,
      );
      res.json(vendor);
    },
  };
}
