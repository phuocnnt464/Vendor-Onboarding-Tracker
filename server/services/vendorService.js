// Điều phối nghiệp vụ vendor: đọc dữ liệu, hỏi domain, ghi vendor + event trong một transaction.

import {
  DomainError,
  allowedStages,
  allowedStatuses,
  assertCanChangeStage,
  assertCanChangeStatus,
  blockedStages,
  stagesRequiringNote,
} from '../domain/vendorWorkflow.js';
import { daysInStage, isStuck } from '../domain/stuck.js';

export function createVendorService({ db, models, clock, stuckThresholdDays }) {
  const { vendorModel, vendorEventModel } = models;

  function present(vendor, now = clock.now()) {
    return {
      ...vendor,
      daysInStage: daysInStage(vendor, now),
      isStuck: isStuck(vendor, now, stuckThresholdDays),
      allowedStages: allowedStages(vendor),
      allowedStatuses: allowedStatuses(vendor),
      blockedStages: blockedStages(vendor),
      noteRequiredStages: stagesRequiringNote(vendor),
    };
  }

  // Stuck trước (kẹt lâu nhất trước), rồi vendor đang chạy theo số ngày giảm dần, Active cuối cùng.
  const rank = (v) => (v.isStuck ? 0 : v.stage === 'ACTIVE' ? 2 : 1);
  const compare = (a, b) => rank(a) - rank(b) || b.daysInStage - a.daysInStage || a.name.localeCompare(b.name);

  function loadOrThrow(id) {
    const vendor = vendorModel.findById(id);
    if (!vendor) throw new DomainError('NOT_FOUND', `Vendor ${id} not found.`);
    return vendor;
  }

  function assertVersion(vendor, expectedVersion) {
    if (vendor.version !== expectedVersion) {
      throw new DomainError(
        'VERSION_CONFLICT',
        'Someone else just updated this vendor. Please reload.',
        { currentVersion: vendor.version },
      );
    }
  }

  function conflict(id) {
    const current = vendorModel.findById(id);
    return new DomainError('VERSION_CONFLICT', 'Someone else just updated this vendor. Please reload.', {
      currentVersion: current?.version,
    });
  }

  return {
    listVendors() {
      const now = clock.now();
      const vendors = vendorModel
        .findAllWithCoordinator()
        .map((v) => present(v, now))
        .sort(compare);
      return { now: now.toISOString(), stuckThresholdDays, vendors };
    },

    getEvents(vendorId) {
      loadOrThrow(vendorId);
      return { vendorId, events: vendorEventModel.findByVendorId(vendorId) };
    },

    changeStage(vendorId, toStage, expectedVersion, note, user) {
      const vendor = loadOrThrow(vendorId);
      assertVersion(vendor, expectedVersion);
      assertCanChangeStage(vendor, toStage, note);

      const now = clock.now().toISOString();
      db.transaction(() => {
        const changed = vendorModel.updateStageIfVersion({
          id: vendorId,
          stage: toStage,
          stageEnteredAt: now,
          expectedVersion,
        });
        if (changed === 0) throw conflict(vendorId);

        vendorEventModel.insertEvent({
          vendorId,
          type: 'STAGE_CHANGED',
          from: vendor.stage,
          to: toStage,
          changedBy: user.id,
          changedAt: now,
          note,
        });
        if (vendor.status !== 'IN_PROGRESS') {
          vendorEventModel.insertEvent({
            vendorId,
            type: 'STATUS_CHANGED',
            from: vendor.status,
            to: 'IN_PROGRESS',
            changedBy: user.id,
            changedAt: now,
            note: 'Status reset automatically on stage change',
          });
        }
      })();

      return present(vendorModel.findById(vendorId));
    },

    changeStatus(vendorId, toStatus, expectedVersion, note, user) {
      const vendor = loadOrThrow(vendorId);
      assertVersion(vendor, expectedVersion);
      assertCanChangeStatus(vendor, toStatus, note);

      const now = clock.now().toISOString();
      db.transaction(() => {
        const changed = vendorModel.updateStatusIfVersion({ id: vendorId, status: toStatus, expectedVersion });
        if (changed === 0) throw conflict(vendorId);

        vendorEventModel.insertEvent({
          vendorId,
          type: 'STATUS_CHANGED',
          from: vendor.status,
          to: toStatus,
          changedBy: user.id,
          changedAt: now,
          note,
        });
      })();

      return present(vendorModel.findById(vendorId));
    },
  };
}
