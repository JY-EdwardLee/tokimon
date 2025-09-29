// utils/time.ts

/**
 * 한국어 상대 시간 포맷터
 * - 방금 전 (< 60초)
 * - n분 전 (< 60분)
 * - n시간 전 (< 24시간)
 * - n일 전 (그 이상)
 */
export function formatRelativeTime(input?: string | number | Date): string {
  if (input == null) return '';
  const t = typeof input === 'string' || typeof input === 'number' ? new Date(input).getTime() : input.getTime();
  if (!Number.isFinite(t)) return '';

  const now = Date.now();
  const diffSec = Math.max(0, Math.floor((now - t) / 1000));

  if (diffSec < 60) return '방금 전';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}시간 전`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}일 전`;
}

/**
 * 기준 시간(from)과 대상 시간(to)로 상대시간을 계산합니다.
 * to가 미래면 0초 경과로 간주합니다.
 */
export function formatRelativeBetween(from: Date | number, to: Date | number): string {
  const start = typeof from === 'number' ? from : from.getTime();
  const end = typeof to === 'number' ? to : to.getTime();
  return formatRelativeTime(Math.min(end, Date.now()) - (Date.now() - start));
}
