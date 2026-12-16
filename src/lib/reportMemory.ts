// 기여 기록 리포트 id 를 "이 기기"에서 기억해 두는 작은 저장소예요.
//
// 왜 필요한가: BE 에는 리포트 목록 조회 API 가 없고(ReportController 는 POST 생성, GET /{reportId},
// PUT my-explanation, PUT my-confirmation 뿐), 방 응답·메시지 어디에도 reportId 가 실려 오지 않아요.
// 그래서 방장이 리포트를 만든 뒤에는 그 응답의 id 를 기억해 두지 않으면 다시 열 방법이 없어요.
// (같은 방에서 POST 를 다시 보내면 새 스냅샷이 만들어져 이전 것이 SUPERSEDED 가 되고 팀원 확인이 처음부터 다시라서,
//  "id 를 얻으려고 다시 만드는" 방법은 쓰면 안 돼요.)
//
// 한계: 이 값은 브라우저(localStorage)에만 있어요. 다른 팀원은 방장이 공유해 준 주소(#/rooms/방/reports/id)를
// 한 번 열면 그 기기에도 기억돼요. 근본 해결은 BE 가 최신 리포트 id 를 내려주는 것이에요.
const KEY = 'tm.reportIds';

function read(): Record<string, string> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return raw && typeof raw === 'object' ? (raw as Record<string, string>) : {};
  } catch {
    return {}; // 저장값이 깨졌으면 없는 것으로 봐요.
  }
}

/** 이 방의 리포트 id 를 기억해요. 새 버전을 만들면 새 id 로 덮어써요. */
export function rememberReportId(roomId: string, reportId: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [roomId]: reportId }));
  } catch {
    /* 저장소가 막힌 브라우저(사생활 보호 모드 등)에서는 기억만 못 할 뿐이라 무시해요. */
  }
}

/** 기억한 id 가 이 id 와 같을 때만 지워요(다른 새 id 를 기억하고 있다면 건드리지 않아요). */
export function forgetReportId(roomId: string, reportId: string) {
  try {
    const all = read();
    if (all[roomId] !== reportId) return;
    delete all[roomId];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* 저장소가 막힌 브라우저에서는 지우지 못할 뿐이라 무시해요. */
  }
}

/** 이 기기에서 기억한 이 방의 리포트 id. 없으면 null. */
export function recalledReportId(roomId: string): string | null {
  return read()[roomId] ?? null;
}

/** 방 단계가 마무리인지. BE ReportService.WRAP_UP_PHASES(WRAP_UP, CLOSED)와 같아야 해요. */
export const canCreateReport = (phase: string, isDemo = false) =>
  // 데모 방은 단계와 상관없이 만들 수 있어요(BE 가 데모 방은 방 단계 확인을 건너뛰어요, 이슈 #153).
  isDemo || phase === 'WRAP_UP' || phase === 'CLOSED';
