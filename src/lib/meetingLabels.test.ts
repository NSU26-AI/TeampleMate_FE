// 회의 화면(4-1~4-3)에서 쓰는 순수 함수 단위 테스트.
// 서버(BE)가 실제로 만드는 문자열 모양을 그대로 넣어서, live 환경에서도 시안과 같은 표기가 나오는지 확인해요.
import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import { agendaErrorMessage, agendaSourceLabel, parseSlotLabel, slotTitle, voteButtonText, voteProgress } from './meetingLabels';

describe('parseSlotLabel', () => {
  it('BE 투표 선택지(M/d(E) HH:mm–HH:mm, en dash)를 요일·날짜·시각으로 나눠요', () => {
    expect(parseSlotLabel('12/15(월) 14:00–15:00')).toEqual({ day: '월', date: '12/15', start: '14:00', end: '15:00' });
  });
  it('날짜·시각이 한 자리여도 읽어요', () => {
    expect(parseSlotLabel('1/5(화) 9:00–10:30')).toEqual({ day: '화', date: '1/5', start: '9:00', end: '10:30' });
  });
  it('시연(mock) 문구도 읽어요', () => {
    expect(parseSlotLabel('수 11/25 · 15:00 – 16:00')).toEqual({ day: '수', date: '11/25', start: '15:00', end: '16:00' });
  });
  it('모르는 모양이면 null이에요', () => {
    expect(parseSlotLabel('내일 오후')).toBeNull();
    expect(parseSlotLabel('')).toBeNull();
  });
});

describe('slotTitle / voteButtonText', () => {
  it('시안 4-2 모양: "화 11/25・15:00 – 16:00" / "화 15:00에 투표하기"', () => {
    expect(slotTitle('11/25(화) 15:00–16:00')).toBe('화 11/25・15:00 – 16:00');
    expect(voteButtonText('11/25(화) 15:00–16:00')).toBe('화 15:00에 투표하기');
  });
  it('파싱에 실패하면 label 원문을 그대로 써요', () => {
    expect(slotTitle('내일 오후')).toBe('내일 오후');
    expect(voteButtonText('내일 오후')).toBe('내일 오후에 투표하기');
  });
  it('선택지가 없으면 기본 문구예요', () => {
    expect(voteButtonText(undefined)).toBe('투표하기');
  });
});

describe('voteProgress', () => {
  const opt = (count: number) => ({ id: String(count), label: '', action: 'SELECT_SLOT', count });
  it('BE는 1인 1표라서 선택지별 득표수 합이 투표한 사람 수예요', () => {
    expect(voteProgress([opt(2), opt(1), opt(0)], 4)).toEqual({ voted: 3, total: 4 });
  });
  it('전체 인원이 득표 합보다 작게 오면 득표 합으로 맞춰요(0명 나눗셈 방지)', () => {
    expect(voteProgress([opt(3)], 0)).toEqual({ voted: 3, total: 3 });
  });
});

describe('agendaSourceLabel', () => {
  it('BE AgendaSourceKind 6가지를 모두 한국어로 바꿔요', () => {
    expect(agendaSourceLabel('MANUAL')).toBe('직접 추가');
    expect(agendaSourceLabel('DEFERRED_DECISION')).toBe('지난 회의 보류 안건');
    expect(agendaSourceLabel('BLOCKED_TASK')).toBe('막힌 작업');
    expect(agendaSourceLabel('MILESTONE')).toBe('다가오는 마일스톤');
    expect(agendaSourceLabel('DEVIL_CARD')).toBe('악역 카드에서 온 안건');
    expect(agendaSourceLabel('UNASSIGNED_TASKS')).toBe('담당 없는 할 일');
  });
  it('모르는 값은 "직접 추가"가 아니라 안전한 기본 라벨이에요', () => {
    expect(agendaSourceLabel('SOMETHING_NEW')).toBe('에이전트가 정리');
  });
});

describe('agendaErrorMessage', () => {
  it('403은 방장만 고칠 수 있다고 알려요', () => {
    expect(agendaErrorMessage(new ApiError(403, { code: 'FORBIDDEN', message: 'x' }))).toContain('방장');
  });
  it('VERSION_CONFLICT는 다시 불러오라고 알려요', () => {
    expect(agendaErrorMessage(new ApiError(409, { code: 'VERSION_CONFLICT', message: 'x' }))).toContain('다시');
  });
  it('그 밖의 오류는 공통 오류 문구를 써요', () => {
    expect(agendaErrorMessage(new Error('boom'))).toBe('잠시 후 다시 시도해 주세요.');
  });
});
