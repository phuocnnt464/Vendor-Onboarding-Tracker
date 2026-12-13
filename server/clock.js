import { config } from './config.js';

/**
 * Tạo một đồng hồ. Nếu có `fixed` (ISO string) thì luôn trả thời điểm đó,
 * ngược lại trả giờ hệ thống. Toàn bộ code lấy "bây giờ" qua clock.now()
 * để test chính xác và demo ổn định.
 */
export function createClock(fixed = null) {
  if (fixed) {
    const fixedDate = new Date(fixed);
    if (Number.isNaN(fixedDate.getTime())) {
      throw new Error(`Invalid APP_NOW value: ${fixed}`);
    }
    return { now: () => new Date(fixedDate.getTime()) };
  }
  return { now: () => new Date() };
}

export const clock = createClock(config.appNow);
