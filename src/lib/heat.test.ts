// 4-1 빈 시간 표 셀 단계와 범례 테스트. 팀원 수가 몇 명이어도 전원/일부/없음이 맞아야 해요.
import { describe, expect, it } from 'vitest';
import { heatLegend, heatLevel } from './heat';

describe('heatLevel', () => {
  it('3명 팀: 시안과 같아요(3=전원, 2=진한 일부, 1=연한 일부, 0=없음)', () => {
    expect([3, 2, 1, 0].map((n) => heatLevel(n, 3))).toEqual(['all', 'two', 'one', 'none']);
  });
  it('4명 팀: 3명이 비는 칸이 "없음"으로 떨어지면 안 돼요', () => {
    expect([4, 3, 2, 1, 0].map((n) => heatLevel(n, 4))).toEqual(['all', 'two', 'two', 'one', 'none']);
  });
  it('5명 팀', () => {
    expect([5, 4, 3, 2, 1, 0].map((n) => heatLevel(n, 5))).toEqual(['all', 'two', 'two', 'one', 'one', 'none']);
  });
  it('1~2명 팀', () => {
    expect([1, 0].map((n) => heatLevel(n, 1))).toEqual(['all', 'none']);
    expect([2, 1, 0].map((n) => heatLevel(n, 2))).toEqual(['all', 'two', 'none']);
  });
  it('전체 인원이 0이면 모두 없음이에요', () => {
    expect(heatLevel(0, 0)).toBe('none');
  });
});

describe('heatLegend', () => {
  it('3명 팀은 시안 그대로 "3명 모두 / 2명 / 1명"', () => {
    expect(heatLegend(3)).toEqual({ all: '3명 모두', two: '2명', one: '1명' });
  });
  it('4명 팀은 범위로 써요', () => {
    expect(heatLegend(4)).toEqual({ all: '4명 모두', two: '2~3명', one: '1명' });
  });
  it('6명 팀', () => {
    expect(heatLegend(6)).toEqual({ all: '6명 모두', two: '3~5명', one: '1~2명' });
  });
  it('2명 팀은 연한 단계가 없어요', () => {
    expect(heatLegend(2)).toEqual({ all: '2명 모두', two: '1명', one: null });
  });
});
