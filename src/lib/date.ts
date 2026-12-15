// 날짜 표시. 서버는 offset을 포함한 ISO 8601, 날짜만은 YYYY-MM-DD예요. 화면은 방 timezone(Asia/Seoul) 기준으로 보여줘요.
import { USE_MOCK } from '../api/client';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const TZ = 'Asia/Seoul';

type Parts = { y: number; m: number; d: number; hh: number; mm: number; dow: number };

function parts(iso: string): Parts {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-').map(Number);
    return { y, m, d, hh: 0, mm: 0, dow: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
  }
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const o: Record<string, string> = {};
  for (const p of f.formatToParts(new Date(iso))) o[p.type] = p.value;
  const y = +o.year, m = +o.month, d = +o.day;
  return { y, m, d, hh: +o.hour, mm: +o.minute, dow: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}
const pad = (n: number) => String(n).padStart(2, '0');

/** 시연용 데이터의 '오늘'. 시안 속 날짜(D-3, D-25)가 맞도록 11/22로 둬요. */
export function today(): string {
  if (USE_MOCK) return '2026-11-22';
  const p = parts(new Date().toISOString());
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

/** 지금 시각(ISO). 시연용 데이터에서는 시안 속 대화 날짜(11/26 오전)에 맞춰 고정해요. 마감 "오늘/내일" 표시 비교에 써요. */
export function nowIso(): string {
  return USE_MOCK ? '2026-11-26T10:20:00+09:00' : new Date().toISOString();
}

/** '2026-12-10' 또는 ISO 시각 → '12/10 (목)' */
export function formatDayWithWeekday(iso: string): string {
  const p = parts(iso);
  return `${p.m}/${p.d} (${WEEKDAYS[p.dow]})`;
}
/** → '12/10' */
export function formatShortDay(iso: string): string {
  const p = parts(iso);
  return `${p.m}/${p.d}`;
}
/** → '화' */
export function weekday(iso: string): string {
  return WEEKDAYS[parts(iso).dow];
}
/** → '15:00' */
export function formatTime(iso: string): string {
  const p = parts(iso);
  return `${pad(p.hh)}:${pad(p.mm)}`;
}
/** → '2026년 12월 17일' (+ ' (목)') */
export function formatFullDate(iso: string, withWeekday = false): string {
  const p = parts(iso);
  return `${p.y}년 ${p.m}월 ${p.d}일${withWeekday ? ` (${WEEKDAYS[p.dow]})` : ''}`;
}
/** → '11월 25일 (화)' */
export function formatMonthDay(iso: string): string {
  const p = parts(iso);
  return `${p.m}월 ${p.d}일 (${WEEKDAYS[p.dow]})`;
}
/** → '11/26 (수) 10:02' */
export function formatDayTime(iso: string): string {
  return `${formatDayWithWeekday(iso)} ${formatTime(iso)}`;
}
/** → '11/25 (화) 15:00 – 16:00' */
export function formatRange(startIso: string, endIso: string, style: 'slash' | 'short' = 'slash'): string {
  if (style === 'short') return `${weekday(startIso)} ${formatShortDay(startIso)} · ${formatTime(startIso)} – ${formatTime(endIso)}`;
  return `${formatDayWithWeekday(startIso)} ${formatTime(startIso)} – ${formatTime(endIso)}`;
}
/** 날짜만 비교한 남은 일수 (오늘 0, 내일 1, 어제 -1) */
export function daysUntil(iso: string, from = today()): number {
  const a = parts(iso), b = parts(from);
  return Math.round((Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(b.y, b.m - 1, b.d)) / 86400000);
}
/** → 'D-3', 'D-day', 'D+1' */
export function dLabel(iso: string, from = today()): string {
  const n = daysUntil(iso, from);
  return n === 0 ? 'D-day' : n > 0 ? `D-${n}` : `D+${-n}`;
}
/** ISO → <input type="date"> 값 */
export function toDateInput(iso: string): string {
  const p = parts(iso);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}
/** <input type="date"> 값 → 그날 23:59 (Asia/Seoul) ISO. 마감은 그날 끝까지로 봐요. */
export function fromDateInput(date: string, time = '23:59'): string {
  return `${date}T${time}:00+09:00`;
}
/** 분 → '4시간', '1시간 30분', '40분' */
export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60), m = min % 60;
  return h && m ? `${h}시간 ${m}분` : h ? `${h}시간` : `${m}분`;
}
/** 예상 시간 → 할 일 크기 라벨 ('소 · 2시간', '중 · 4시간', '대 · 8시간') */
export function sizeLabel(min: number): string {
  const s = min <= 120 ? '소' : min <= 240 ? '중' : '대';
  return `${s} · ${formatMinutes(min)}`;
}

/** 'YYYY-MM-DD' + n일 */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
/** 회의 찾기 주간(월~금)의 월요일. 오늘이 주말이면 다음 주 월요일이에요. offset은 주 단위. */
export function meetingWeekStart(offset = 0, from = today()): string {
  const dow = parts(from).dow; // 0 일 ~ 6 토
  const toMonday = dow === 0 ? 1 : dow === 6 ? 2 : 1 - dow;
  return addDays(from, toMonday + offset * 7);
}
/** '2026-11-23' → '11월 23일' */
export function formatMonthDayPlain(date: string): string {
  const p = parts(date);
  return `${p.m}월 ${p.d}일`;
}

/** 한 학기 길이(주). 사용자 결정: 15주차 기준, 휴강·공휴일은 고려하지 않아요. */
export const TERM_WEEKS = 15;
/**
 * 시간표 확정(A015) 때 WEEKLY 수업에 보내는 반복 기간.
 * BE는 이 기간(validUntil 당일 포함)으로 반복 수업을 잘라 바쁜 시간·회의 후보·담당 후보를 계산해요.
 * 학기 시작일을 고정하면 이미 학기 중인 사용자의 시간표가 짧아지므로 '확정하는 날부터 15주(105일 뒤)'로 잡아요.
 * 순수 함수라서 오늘 날짜를 인자로 받아요(시연 모드의 today()는 11/22 고정이라 테스트에서 주입해요).
 */
export function termRange(todayStr: string): { validFrom: string; validUntil: string } {
  return { validFrom: todayStr, validUntil: addDays(todayStr, TERM_WEEKS * 7) };
}
