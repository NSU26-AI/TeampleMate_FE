// 6-5·6-5b·6-6 화면이 BE 응답을 해석하는 규칙(src/lib/agentView.ts) 단위 테스트.
// 화면 없이 입력값 -> 문구/판정만 확인해요. 근거는 BE 코드(MessageKind, TraceQueryService, TriggerType 등)예요.
import { describe, expect, it } from 'vitest';
import type * as T from '../api/types';
import {
  complaintCategoryLabel,
  complaintStatusText,
  closesLabel,
  isStepRejected,
  publishTimeText,
  reviewReasonLabel,
  traceSubtitle,
  triggerLabel,
  voteBadges,
} from './agentView';

const vote = (kind: T.Vote['kind']): T.Vote =>
  ({ id: 'v', roomId: 'r', kind, title: 't', status: 'OPEN', closesAt: '2026-11-26T18:41:00+09:00', options: [], myOptionId: null, winningOptionId: null, needsOwnerResolution: false });

describe('voteBadges: 칩은 메시지 kind(VOTE뿐)가 아니라 투표의 kind로 정해요', () => {
  it('재배분 투표는 "재배분 투표"(warn)이고 검토 통과 칩은 없어요', () => {
    expect(voteBadges(vote('REASSIGN'))).toEqual({ label: '재배분 투표', tone: 'warn', reviewed: false });
  });
  it('규칙 투표(TEAM_RULE)는 "규칙 제안"이고 "검토 에이전트 통과" 칩이 붙어요', () => {
    expect(voteBadges(vote('TEAM_RULE'))).toEqual({ label: '규칙 제안', tone: 'primary', reviewed: true });
  });
  it('회의 시간 투표는 "회의 시간 투표"예요', () => {
    expect(voteBadges(vote('MEETING_TIME'))).toMatchObject({ label: '회의 시간 투표', reviewed: false });
  });
});

describe('isStepRejected: 단계 실패는 resultSummary가 "거절"로 시작할 때만이에요', () => {
  const step = (resultSummary: string, reasonSummary = '이유') => ({ sequence: 1, tool: 'send_message', reasonSummary, resultSummary });
  it('"성공"은 실패가 아니에요', () => expect(isStepRejected(step('성공'))).toBe(false));
  it('"거절: FOLLOWUP_LIMIT"은 실패예요', () => expect(isStepRejected(step('거절: FOLLOWUP_LIMIT'))).toBe(true));
  it('reasonSummary가 "반려"로 시작해도 resultSummary가 성공이면 실패가 아니에요(문자열 추측 금지)', () => {
    expect(isStepRejected(step('성공', '반려된 줄 알았지만'))).toBe(false);
  });
});

describe('triggerLabel / traceSubtitle', () => {
  it('BE TriggerType 값을 한국어로 바꿔요', () => {
    expect(triggerLabel('HOURLY')).toBe('정기 점검');
    expect(triggerLabel('REPLY')).toBe('팀원 답장');
    expect(triggerLabel('MINUTES_READY')).toBe('회의록 정리');
    expect(triggerLabel('VOTE_CLOSED')).toBe('투표 종료');
    expect(triggerLabel('ASSIGNMENT_REJECTED')).toBe('담당 제안 거절');
    expect(triggerLabel('PRE_SUBMISSION')).toBe('제출 전 점검');
  });
  it('COMPLAINT_BATCH는 고충을 드러내지 않는 중립 문구예요(팀 화면)', () => {
    expect(triggerLabel('COMPLAINT_BATCH')).not.toMatch(/고충/);
  });
  it('모르는 값은 안전한 기본 문구예요(enum 원문 노출 금지)', () => {
    expect(triggerLabel('NEW_ONE')).toBe('에이전트 실행');
  });
  it('부제는 "라벨 · 날짜 시각 · 에이전트가 거친 순서예요" 형태예요(시안 6-5b)', () => {
    expect(traceSubtitle('HOURLY', '2026-11-27T21:00:00+09:00')).toBe('정기 점검 · 11/27 21:00 · 에이전트가 거친 순서예요');
  });
});

describe('reviewReasonLabel: 검토 실패 사유(ReviewFailureReason)', () => {
  it('BE가 허용하는 3개 값을 한국어로 안내해요', () => {
    expect(reviewReasonLabel('REPORTER_INFERENCE')).toMatch(/짐작/);
    expect(reviewReasonLabel('TARGETING')).toMatch(/지목/);
    expect(reviewReasonLabel('EVIDENCE_MISMATCH')).toMatch(/근거/);
  });
  it('모르는 값·null은 안전한 기본 문구예요', () => {
    expect(reviewReasonLabel('WHATEVER')).toBe('검토 기준에 맞지 않았어요');
    expect(reviewReasonLabel(null)).toBe('검토 기준에 맞지 않았어요');
  });
});

describe('closesLabel: 마감 표시', () => {
  const now = '2026-11-26T10:20:00+09:00';
  it('오늘이면 "오늘 HH:mm 마감"', () => expect(closesLabel('2026-11-26T18:41:00+09:00', now)).toBe('오늘 18:41 마감'));
  it('오늘이 아니면 날짜를 표기해요', () => expect(closesLabel('2026-11-28T21:00:00+09:00', now)).toBe('11/28 (토) 21:00 마감'));
});

describe('publishTimeText: 게시 시각은 방 설정 complaintBatchTime이에요(승인 기한 expiresAt이 아니라)', () => {
  it('아직 안 지났으면 오늘', () => expect(publishTimeText('21:00', '2026-11-27T19:45:00+09:00')).toBe('오늘 21:00'));
  it('이미 지났으면 내일', () => expect(publishTimeText('21:00', '2026-11-27T21:30:00+09:00')).toBe('내일 21:00'));
  it('정확히 같은 시각이면 내일(BE 만료 규칙처럼 같은 순간은 지난 것으로)', () => expect(publishTimeText('21:00', '2026-11-27T21:00:00+09:00')).toBe('내일 21:00'));
});

describe('complaintCategoryLabel', () => {
  it('PRD F-13 분류 5종과 분류 전(UNCLASSIFIED/null)', () => {
    expect(complaintCategoryLabel('ATTENDANCE')).toBe('지각·불참');
    expect(complaintCategoryLabel('DELAY')).toBe('할 일 지연');
    expect(complaintCategoryLabel('WORKLOAD')).toBe('업무 쏠림');
    expect(complaintCategoryLabel('NO_RESPONSE')).toBe('연락 안 됨');
    expect(complaintCategoryLabel('UNVERIFIABLE')).toBe('데이터로 확인 불가');
    expect(complaintCategoryLabel('UNCLASSIFIED')).toBe('분류 전');
    expect(complaintCategoryLabel(null)).toBe('분류 전');
  });
});

describe('complaintStatusText: 상태 10종 모두 문구가 있어요', () => {
  const c = (status: string, extra: Partial<T.Complaint> = {}): T.Complaint => ({ id: '1', category: 'ATTENDANCE', status, mySummary: null, approvalId: null, resultVoteId: null, nextCheckAt: null, ...extra });
  const statuses = ['RECEIVED', 'VERIFIED', 'UNVERIFIED', 'REVIEWING', 'AWAITING_APPROVAL', 'APPROVED', 'REJECTED', 'EXPIRED', 'PUBLISHED', 'RESOLVED'];
  it.each(statuses)('%s', (s) => {
    const t = complaintStatusText(c(s), '21:00');
    expect(t.label).toBeTruthy();
    expect(t.detail).toBeTruthy();
  });
  it('확인 불가는 팀에 꺼내지 않고 말한 사람에게만 1:1로 이유를 답한다는 안내예요(F-13)', () => {
    const t = complaintStatusText(c('UNVERIFIED'), '21:00');
    expect(t.label).toBe('확인 불가');
    expect(t.detail).toMatch(/팀에는 꺼내지 않/);
    expect(t.detail).toMatch(/1:1/);
  });
  it('게시됨은 투표가 끝나면 1:1로 결과를 알려 준다는 안내예요(F-13)', () => {
    expect(complaintStatusText(c('PUBLISHED'), '21:00').detail).toMatch(/투표가 끝나면.*1:1/);
  });
  it('승인됨은 방 설정 시각에 올린다고 알려요', () => {
    expect(complaintStatusText(c('APPROVED'), '21:00').detail).toMatch(/21:00/);
  });
  it('모르는 상태는 안전한 기본 문구예요', () => {
    expect(complaintStatusText(c('NEW'), '21:00').label).toBe('처리 중');
  });
});
