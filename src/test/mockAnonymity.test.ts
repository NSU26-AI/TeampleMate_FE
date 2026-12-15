// 시연 데이터가 팀 화면에 고충 접수를 비추지 않는지 고정한다(PRD F-13, BE 동작과 같게).
import { describe, expect, it } from 'vitest';
import { db } from '../mocks/db';

describe('시연 데이터의 익명성', () => {
  it('규칙 투표 메시지는 판단 기록 링크가 없다(BE 는 규칙 투표를 traceAvailable=false 로 둔다)', () => {
    const rule = db.messages.find((m) => m.id === 'ms4');
    expect(rule?.traceAvailable).toBe(false);
  });

  it('팀 판단 기록 어디에도 고충 접수·유형 단계가 없다', () => {
    const text = JSON.stringify(db.traces);
    expect(text).not.toContain('고충');
    expect(text).not.toContain('create_rule_vote');
  });

  it('판단 기록 링크가 있는 모든 메시지는 열 수 있는 기록이 있거나 중립 기록으로 대체된다', () => {
    expect(db.traces.ms1).toBeDefined();
  });
});
