// Tính số ngày ở stage và cờ stuck. Hàm thuần, `now` luôn được truyền vào.

export const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_STUCK_THRESHOLD_DAYS = 7;

/** Số ngày trọn vẹn vendor đã ở stage hiện tại. */
export function daysInStage(vendor, now) {
  const entered = new Date(vendor.stageEnteredAt).getTime();
  const diff = new Date(now).getTime() - entered;
  return Math.max(0, Math.floor(diff / DAY_MS));
}

/** Stuck khi ở một stage (trừ ACTIVE) quá `threshold` ngày: đúng 7 ngày chưa stuck, ngày thứ 8 mới stuck. */
export function isStuck(vendor, now, threshold = DEFAULT_STUCK_THRESHOLD_DAYS) {
  return vendor.stage !== 'ACTIVE' && daysInStage(vendor, now) > threshold;
}
