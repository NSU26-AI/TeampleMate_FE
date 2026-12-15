// 4-1 빈 시간 표: 칸 색 단계와 범례를 정하는 순수 함수.
// 예전에는 "전원이면 all, 정확히 2명이면 two, 정확히 1명이면 one"으로 나눠서
// 팀원이 4명 이상이면 3명이 비는 칸(전원은 아님)이 '없음' 색이 되는 오류가 있었어요.

/** 칸의 색 단계. CSS 클래스 heat__cell--{all|two|one|none}과 같아요. */
export type HeatLevel = 'all' | 'two' | 'one' | 'none';

/**
 * 비는 사람 수(n)와 전체 인원(total)으로 색 단계를 정해요.
 * - all: 전원이 비어요(n >= total)
 * - two: 절반 이상이 비어요(진한 일부). 3명 팀이면 2명
 * - one: 1명 이상이지만 절반 미만이에요(연한 일부). 3명 팀이면 1명
 * - none: 아무도 비지 않아요(전체 인원이 0명일 때도 포함)
 */
export function heatLevel(n: number, total: number): HeatLevel {
  if (n <= 0 || total <= 0) return 'none';
  if (n >= total) return 'all';
  return n >= Math.ceil(total / 2) ? 'two' : 'one';
}

// 숫자 범위를 "2명" 또는 "2~3명"으로 써요.
const range = (a: number, b: number) => (a === b ? `${a}명` : `${a}~${b}명`);

/**
 * 범례 문구. 3명 팀은 시안 그대로 "3명 모두 / 2명 / 1명"이고,
 * 더 큰 팀은 같은 기준(절반)으로 범위를 써요. 해당하는 칸이 없는 단계는 null이에요(예: 2명 팀의 연한 일부).
 */
export function heatLegend(total: number): { all: string; two: string; one: string | null } {
  const half = Math.ceil(total / 2);
  return {
    all: `${total}명 모두`,
    two: range(half, Math.max(half, total - 1)),
    one: half > 1 ? range(1, half - 1) : null,
  };
}
