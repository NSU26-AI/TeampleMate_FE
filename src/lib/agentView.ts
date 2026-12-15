// 6-5 에이전트 대화창 · 6-5b 판단 기록 · 6-6 1:1 대화가 BE 응답을 화면 문구로 바꾸는 규칙 모음.
// 화면(Agent.tsx)에는 그리는 일만 남기고, "이 값이면 어떤 문구/색인가"는 여기에 모아 단위 테스트로 고정해요.
// 근거(2026-12-16 BE 코드 대조):
//  - 메시지 종류(MessageKind)는 CHAT·FOLLOWUP·ASSIGNMENT·VOTE·APPROVAL_CARD·SUMMARY·PRIVATE_REPLY뿐이에요.
//    재배분·규칙 투표는 모두 kind=VOTE + voteId라서, 칩은 투표(Vote.kind)로 가려야 해요.
//  - 판단 기록(TraceResponse)의 resultSummary는 성공이면 "성공", 아니면 "거절: 코드"예요.
//  - 고충(ComplaintResponse)의 category는 분류 전에 UNCLASSIFIED, status는 ComplaintStatus 10종이에요.
import type * as T from '../api/types';
import { formatDayWithWeekday, formatShortDay, formatTime } from './date';

// ── 6-5 투표 카드 칩 ───────────────────────────────────
export interface VoteBadges {
  /** 카드 왼쪽 위 칩 글자 */
  label: string;
  /** 칩 색. 재배분은 주황(warn), 나머지는 보라(primary) */
  tone: 'warn' | 'primary';
  /** "검토 에이전트 통과" 칩을 보여줄지 */
  reviewed: boolean;
}

/**
 * 투표 종류별 칩. 규칙 제안(TEAM_RULE)에만 "검토 에이전트 통과"가 붙어요.
 * BE는 검토 통과 기록(RulePublishPolicy)이 없으면 규칙 투표를 열지 않으므로, 게시된 규칙 투표라면 이 칩은 사실이에요.
 */
export function voteBadges(vote: Pick<T.Vote, 'kind'>): VoteBadges {
  switch (vote.kind) {
    case 'REASSIGN':
      return { label: '재배분 투표', tone: 'warn', reviewed: false };
    case 'TEAM_RULE':
      return { label: '규칙 제안', tone: 'primary', reviewed: true };
    case 'MEETING_TIME':
      return { label: '회의 시간 투표', tone: 'primary', reviewed: false };
    default:
      // 새 종류가 생겨도 칩이 비지 않게 중립 문구로 둬요.
      return { label: '투표', tone: 'primary', reviewed: false };
  }
}

/** 투표 마감 문구. 오늘이면 "오늘 18:41 마감", 아니면 날짜를 붙여 "11/28 (토) 21:00 마감". now는 비교할 현재 시각(ISO). */
export function closesLabel(closesAt: string, now: string): string {
  const sameDay = formatDayWithWeekday(closesAt) === formatDayWithWeekday(now);
  return `${sameDay ? '오늘' : formatDayWithWeekday(closesAt)} ${formatTime(closesAt)} 마감`;
}

// ── 6-5b 판단 기록 ─────────────────────────────────────
/** 도구 호출 한 단계가 거절됐는지. BE가 거절이면 resultSummary를 "거절: 코드"로 주므로 그것만 봐요(reasonSummary 문장 추측 금지). */
export function isStepRejected(step: Pick<T.Trace['steps'][number], 'resultSummary'>): boolean {
  return step.resultSummary.startsWith('거절');
}

// BE TriggerType(에이전트가 깨어난 이유) → 한국어. 팀 화면에도 나가므로 고충을 드러내는 말은 쓰지 않아요.
const TRIGGER_LABEL: Record<string, string> = {
  HOURLY: '정기 점검',
  REPLY: '팀원 답장',
  MINUTES_READY: '회의록 정리',
  VOTE_CLOSED: '투표 종료',
  ASSIGNMENT_REJECTED: '담당 제안 거절',
  // 고충을 모아 처리하는 시각에 깨어난 실행이에요. "고충"이라고 쓰면 팀 화면에서 고충 접수가 추측되므로 중립 문구로 둬요.
  COMPLAINT_BATCH: '정해진 시각 처리',
  PRE_SUBMISSION: '제출 전 점검',
};
export const triggerLabel = (trigger: string): string => TRIGGER_LABEL[trigger] ?? '에이전트 실행';

/** 판단 기록 시트 부제. 시안 6-5b: "규칙 제안 · 11/27 21:00 · 에이전트가 거친 순서예요" (맨 앞은 trigger 라벨, 시각은 메시지 시각). */
export const traceSubtitle = (trigger: string, at: string): string =>
  `${triggerLabel(trigger)} · ${formatShortDay(at)} ${formatTime(at)} · 에이전트가 거친 순서예요`;

const DEFAULT_REVIEW_REASON = '검토 기준에 맞지 않았어요';
// BE가 받아들이는 실패 사유 3종(ProposalReviewService.FAILURE_REASONS, PRD F-20 "추정 가능 / 특정인 지목 / 근거 불일치").
const REVIEW_REASON: Record<string, string> = {
  REPORTER_INFERENCE: '누가 말했는지 짐작될 수 있어요',
  TARGETING: '특정 팀원을 지목해요',
  EVIDENCE_MISMATCH: '근거 데이터와 맞지 않아요',
};
export const reviewReasonLabel = (reason: string | null): string => (reason && REVIEW_REASON[reason]) || DEFAULT_REVIEW_REASON;

// ── 6-6 승인 카드 ──────────────────────────────────────
/**
 * 승인하면 언제 올라가는지. 게시 시각은 방 설정 complaintBatchTime("HH:mm")이고, Approval.expiresAt은 "응답 기한"(요청 후 24시간)이라 다른 값이에요.
 * 오늘의 처리 시각이 이미 지났으면(같은 순간 포함) 다음 날로 알려요. now는 현재 시각(ISO).
 */
export function publishTimeText(batchTime: string, now: string): string {
  return `${formatTime(now) < batchTime ? '오늘' : '내일'} ${batchTime}`;
}

// ── 6-6 내 고충 상태 ───────────────────────────────────
const CATEGORY_LABEL: Record<string, string> = {
  ATTENDANCE: '지각·불참',
  DELAY: '할 일 지연',
  WORKLOAD: '업무 쏠림',
  NO_RESPONSE: '연락 안 됨',
  UNVERIFIABLE: '데이터로 확인 불가',
};
/** 고충 분류. 분류 전에는 BE가 UNCLASSIFIED(또는 null)를 줘요. */
export const complaintCategoryLabel = (category: string | null): string => (category && CATEGORY_LABEL[category]) || '분류 전';

export interface ComplaintStatusText {
  /** 한두 단어 상태 이름 (칩) */
  label: string;
  /** 한두 문장 설명 */
  detail: string;
  /** 칩 색 */
  tone: 'primary' | 'ok' | 'warn' | 'gray';
}

/**
 * 고충 상태 → 말한 사람에게 보여줄 문구. 문장은 PRD F-13·F-20을 근거로 했어요.
 * batchTime은 방의 고충 처리 시각(complaintBatchTime, 기본 21:00)이에요. 고충 원문은 어디에도 넣지 않아요.
 */
export function complaintStatusText(c: Pick<T.Complaint, 'status' | 'nextCheckAt'>, batchTime: string): ComplaintStatusText {
  switch (c.status) {
    case 'RECEIVED':
      return { label: '받았어요', tone: 'primary', detail: `하루에 한 번, ${batchTime}에 묶어서 데이터로 확인해요.` };
    case 'VERIFIED':
      return { label: '확인 중', tone: 'primary', detail: '데이터로 확인됐어요. 이름 없는 규칙 제안으로 다듬고 있어요.' };
    case 'REVIEWING':
      return { label: '확인 중', tone: 'primary', detail: '검토 에이전트가 이름이나 말투가 드러나지 않는지 확인하고 있어요.' };
    case 'UNVERIFIED':
      return {
        label: '확인 불가',
        tone: 'gray',
        detail: `데이터로 확인되지 않아 팀에는 꺼내지 않아요. 이유는 이 1:1 대화로만 알려 드려요.${c.nextCheckAt ? ` 다시 확인할 때: ${formatDayWithWeekday(c.nextCheckAt)} ${formatTime(c.nextCheckAt)}` : ''}`,
      };
    case 'AWAITING_APPROVAL':
      return { label: '승인 대기', tone: 'warn', detail: '팀에 올리기 전에 내 확인이 필요해요. 아래 카드에서 답해 주세요.' };
    case 'APPROVED':
      return { label: '승인함', tone: 'ok', detail: `승인했어요. 다음 고충 처리 시각(${batchTime})에 이름 없이 팀에 올려요.` };
    case 'REJECTED':
      return { label: '올리지 않음', tone: 'gray', detail: '올리지 않기로 했어요. 팀에는 전달되지 않아요.' };
    case 'EXPIRED':
      return { label: '종료', tone: 'gray', detail: '24시간 안에 답이 없어 팀에 올리지 않고 끝냈어요.' };
    case 'PUBLISHED':
      return { label: '게시됨', tone: 'ok', detail: '이름 없는 규칙 제안으로 팀에 올라갔어요. 투표가 끝나면 1:1로 결과를 알려 드려요.' };
    case 'RESOLVED':
      return { label: '종료', tone: 'gray', detail: '투표가 끝나 마무리됐어요.' };
    default:
      return { label: '처리 중', tone: 'primary', detail: '처리하고 있어요.' };
  }
}
