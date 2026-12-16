// 기여 리포트 생성 가능 여부(canCreateReport) 테스트.
// 막으려는 문제: 방 단계를 마무리로 올리는 화면이 없어서, 시연(데모) 방에서는 리포트 만들기가 항상
// "마무리 단계가 되면 만들 수 있어요."로 막히던 것(이슈 #153). 데모 방은 단계와 상관없이 열려야 하고,
// 일반 방은 BE 규칙(WRAP_UP·CLOSED에서만)대로 계속 막혀야 한다.
import { describe, expect, it } from 'vitest';
import { canCreateReport } from './reportMemory';

describe('canCreateReport', () => {
  it('일반 방은 마무리(WRAP_UP, CLOSED)에서만 만들 수 있다', () => {
    expect(canCreateReport('WRAP_UP')).toBe(true);
    expect(canCreateReport('CLOSED')).toBe(true);
    expect(canCreateReport('IN_PROGRESS')).toBe(false);
    expect(canCreateReport('IN_PROGRESS', false)).toBe(false);
  });

  it('데모 방은 방 단계와 상관없이 만들 수 있다', () => {
    expect(canCreateReport('IN_PROGRESS', true)).toBe(true);
    expect(canCreateReport('PLANNING', true)).toBe(true);
  });
});
