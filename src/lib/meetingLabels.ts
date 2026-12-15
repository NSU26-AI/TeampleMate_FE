// 4-2 투표 화면·4-3 확정 화면의 표시용 순수 함수 모음.
// 서버가 주는 문자열 모양을 그대로 가정해서 시안 모양으로 바꿔요. 화면 코드(Meetings.tsx)에서 빼 둔 이유는
// DB·네트워크 없이 단위 테스트하기 위해서예요.
import { ApiError, errorMessage } from '../api/client';
import type * as T from '../api/types';

/** 투표 선택지 label을 나눈 결과. */
export type SlotParts = { day: string; date: string; start: string; end: string };

const TIME = String.raw`(\d{1,2}:\d{2})`;
// 구분 기호는 서버가 쓰는 en dash(–)가 기본이고, 하이픈·물결도 받아 줘요.
const DASH = String.raw`\s*[–\-~]\s*`;
// BE(MeetingTimeVoteService): "M/d(E) HH:mm–HH:mm" 예) "12/15(월) 14:00–15:00"
const BE_LABEL = new RegExp(String.raw`^(\d{1,2}/\d{1,2})\((.)\)\s+${TIME}${DASH}${TIME}$`);
// 시연(mock) 데이터: "수 11/25 · 15:00 – 16:00"
const MOCK_LABEL = new RegExp(String.raw`^(.)\s+(\d{1,2}/\d{1,2})\s*·\s*${TIME}${DASH}${TIME}$`);

/** label에서 요일·날짜·시작·끝을 뽑아요. 모르는 모양이면 null이라, 호출한 쪽이 원문으로 대신해요. */
export function parseSlotLabel(label: string): SlotParts | null {
  const be = BE_LABEL.exec(label.trim());
  if (be) return { day: be[2], date: be[1], start: be[3], end: be[4] };
  const mock = MOCK_LABEL.exec(label.trim());
  if (mock) return { day: mock[1], date: mock[2], start: mock[3], end: mock[4] };
  return null;
}

/** 후보 카드 제목. 시안 4-2: "화 11/25・15:00 – 16:00". 파싱 실패 시 원문. */
export function slotTitle(label: string): string {
  const p = parseSlotLabel(label);
  return p ? `${p.day} ${p.date}・${p.start} – ${p.end}` : label;
}

/** 아래 큰 버튼 문구. 시안 4-2: "화 15:00에 투표하기". 선택지가 없으면 "투표하기". 파싱 실패 시 원문. */
export function voteButtonText(label: string | undefined): string {
  if (label === undefined) return '투표하기';
  const p = parseSlotLabel(label);
  return p ? `${p.day} ${p.start}에 투표하기` : `${label}에 투표하기`;
}

/**
 * "N / M명 투표". 서버(Vote 응답)는 투표자 목록 없이 선택지별 득표수만 주고,
 * 한 사람이 한 표만 낼 수 있으므로(BallotService가 기존 표를 바꿔요) 득표수 합이 투표한 사람 수예요.
 * total은 투표 대상(투표를 열 때 활성 팀원)이에요. 서버가 이 값을 따로 주지 않아 방의 활성 팀원 수를 넘겨요.
 * 팀원이 투표 뒤에 나가는 등으로 total이 득표 합보다 작아지면 득표 합으로 맞춰 "3 / 2명" 같은 표시를 막아요.
 */
export function voteProgress(options: T.Vote['options'], activeMembers: number): { voted: number; total: number } {
  const voted = options.reduce((sum, o) => sum + o.count, 0);
  return { voted, total: Math.max(activeMembers, voted) };
}

// BE AgendaSourceKind 6가지(meeting/entity/AgendaSourceKind.java)의 한국어 라벨.
const SOURCE_LABEL: Record<string, string> = {
  MANUAL: '직접 추가',
  DEFERRED_DECISION: '지난 회의 보류 안건',
  BLOCKED_TASK: '막힌 작업',
  MILESTONE: '다가오는 마일스톤',
  DEVIL_CARD: '악역 카드에서 온 안건',
  UNASSIGNED_TASKS: '담당 없는 할 일',
};

/** 안건 출처 라벨. 모르는 값(서버에 새 값이 생긴 경우)을 사람이 직접 썼다고 거짓 표시하지 않도록 중립 문구를 써요. */
export function agendaSourceLabel(kind: string): string {
  return SOURCE_LABEL[kind] ?? '에이전트가 정리';
}

/**
 * 안건 저장(A044) 실패 안내. 403은 방장이 아닌 경우, VERSION_CONFLICT는 다른 사람이 먼저 고친 경우예요.
 * 나머지는 공통 오류 문구(errorMessage)를 써요.
 */
export function agendaErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.status === 403) return '안건은 방장만 고칠 수 있어요.';
  if (e instanceof ApiError && e.code === 'VERSION_CONFLICT') return '다른 팀원이 먼저 안건을 고쳤어요. 최신 내용을 다시 불러왔으니 확인한 뒤 다시 시도해 주세요.';
  return errorMessage(e);
}
