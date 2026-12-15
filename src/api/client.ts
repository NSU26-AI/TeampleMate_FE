// API 명세 v0.3 1절 공통 계약을 따르는 fetch 래퍼.
// - 외부 API는 /api/v1, Authorization: Bearer <accessToken>
// - refresh는 HttpOnly 쿠키, 쿠키로 하는 변경 요청은 X-CSRF-Token
// - 성공 본문은 리소스 그대로(봉투 없음), 오류는 { code, message, requestId, fieldErrors }
// - POST 생성/작업은 Idempotency-Key 필수, 202는 { jobId, status, pollAfterMs } 후 2초 폴링
import { COMING_SOON_MESSAGE } from '../lib/messages';
import type { Accepted, Csrf, Error as ApiErrorBody, Job, Token } from './types';

export const API_BASE_URL: string = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
/** VITE_API_BASE_URL이 없으면 예시 데이터로 화면을 띄워요. */
export const USE_MOCK = API_BASE_URL === '';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly fieldErrors: ApiErrorBody['fieldErrors'];
  constructor(status: number, body: Partial<ApiErrorBody>) {
    super(body.message ?? `요청이 실패했어요 (${status})`);
    this.status = status;
    this.code = body.code ?? 'UNKNOWN';
    this.requestId = body.requestId;
    this.fieldErrors = body.fieldErrors ?? [];
  }
}

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

/**
 * A003: CSRF 값은 지금 refresh 쿠키에 묶여 있어요(백엔드 AuthSessionService).
 * refresh를 할 때마다 쿠키가 바뀌므로, 예전 값을 다시 쓰면 403이 나요. 그래서 매번 새로 받아요.
 * refresh 쿠키가 없으면(로그인 전) 401이라 null을 돌려줘요.
 */
async function fetchCsrf(): Promise<string | null> {
  const res = await fetch(`${API_BASE_URL}/api/v1/auth/csrf`, { credentials: 'include', cache: 'no-store' });
  if (!res.ok) return null;
  const body = (await res.json()) as Csrf;
  return body.csrfToken ?? null;
}

/** A004: refresh 쿠키로 access JWT를 새로 받아요. 동시에 여러 요청이 401이어도 한 번만 호출해요. */
export async function refreshAccessToken(): Promise<boolean> {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const csrf = await fetchCsrf();
        if (!csrf) return false;
        const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          cache: 'no-store',
          headers: { 'X-CSRF-Token': csrf },
        });
        if (!res.ok) return false;
        const token = (await res.json()) as Token;
        accessToken = token.accessToken;
        return true;
      } catch {
        return false;
      } finally {
        setTimeout(() => (refreshing = null), 0);
      }
    })();
  }
  return refreshing;
}

/** A005: 로그아웃. refresh 쿠키와 짝인 CSRF 값을 함께 보내야 해요. */
export async function logout(): Promise<void> {
  const csrf = await fetchCsrf().catch(() => null);
  if (csrf) {
    await fetch(`${API_BASE_URL}/api/v1/auth/logout`, { method: 'POST', credentials: 'include', headers: { 'X-CSRF-Token': csrf } }).catch(() => undefined);
  }
  accessToken = null;
}

/** 로그인이 풀렸을 때(refresh도 실패) 부를 함수. App이 로그인 화면으로 보내도록 등록해요. */
let onSignedOut: (() => void) | null = null;
export function setSignedOutHandler(fn: (() => void) | null) {
  onSignedOut = fn;
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** POST 생성·작업 요청에 넣어요. 같은 키로 다시 보내면 같은 응답이 와요. */
  idempotencyKey?: string;
  query?: Record<string, string | number | boolean | undefined>;
  signal?: AbortSignal;
};

export async function request<T>(path: string, opts: RequestOptions = {}, retried = false): Promise<T> {
  const url = new URL(API_BASE_URL + path, window.location.origin);
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) body = opts.body;
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }

  // no-store: 브라우저가 예전 GET 응답을 캐시에서 꺼내 주면, 바꾼 내용이 새로고침 전까지 안 보여요.
  const res = await fetch(url, { method: opts.method ?? 'GET', headers, body, credentials: 'include', cache: 'no-store', signal: opts.signal });

  if (res.status === 401 && !retried) {
    if (await refreshAccessToken()) return request<T>(path, opts, true);
    onSignedOut?.();
  }
  if (!res.ok) {
    let err: Partial<ApiErrorBody> = {};
    try {
      err = (await res.json()) as ApiErrorBody;
    } catch {
      /* 본문 없음 */
    }
    throw new ApiError(res.status, err);
  }
  if (res.status === 204 || res.status === 303) return undefined as T;
  return (await res.json()) as T;
}

/** 인증이 필요한 파일(예: A043 회의 캘린더 .ics)을 받아 저장해요. 링크로 열면 Authorization 헤더가 빠져 401이 나요. */
export async function downloadFile(path: string, fallbackName: string, retried = false): Promise<void> {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const res = await fetch(API_BASE_URL + path, { headers, credentials: 'include', cache: 'no-store' });
  if (res.status === 401 && !retried && (await refreshAccessToken())) return downloadFile(path, fallbackName, true);
  if (!res.ok) throw new ApiError(res.status, {});
  const blob = await res.blob();
  const cd = res.headers.get('Content-Disposition') ?? '';
  const name = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd)?.[1];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name ? decodeURIComponent(name) : fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/**
 * 백엔드에 아직 없는 API. 서버에 보내지 않고 바로 이 오류를 내요(없는 주소는 서버가 500으로 답해서 원인을 알 수 없어요).
 * 문구는 화면에 그대로 새어 나가도 어색하지 않게 공통 안내(COMING_SOON_MESSAGE)를 써요. what은 코드에서 어떤 API인지 알아보는 용도예요.
 */
export function notInBackend<T>(_what: string): Promise<T> {
  return Promise.reject(new ApiError(501, { code: 'NOT_IN_BACKEND', message: COMING_SOON_MESSAGE }));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 202 응답을 받은 뒤 작업이 끝날 때까지 2초마다 확인해요 (A010). */
export async function waitForJob(accepted: Accepted, onProgress?: (job: Job) => void, signal?: AbortSignal): Promise<Job> {
  for (;;) {
    await sleep(accepted.pollAfterMs ?? 2000);
    if (signal?.aborted) throw new DOMException('취소했어요', 'AbortError');
    const job = await request<Job>(`/api/v1/jobs/${accepted.jobId}`, { signal });
    onProgress?.(job);
    if (job.status === 'SUCCEEDED' || job.status === 'FAILED') return job;
  }
}

/** 사용자에게 보여줄 오류 문구 */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const byCode: Record<string, string> = {
      NOT_IN_BACKEND: e.message,
      NICKNAME_TAKEN: '이 방에 같은 닉네임이 있어요. 다른 이름으로 바꿔 주세요.',
      VERSION_CONFLICT: '다른 팀원이 먼저 고쳤어요. 최신 내용을 다시 불러와 주세요.',
      INVITE_EXPIRED: '초대 링크가 만료됐어요. 방장에게 새 링크를 받아 주세요.',
      TIMETABLE_REQUIRED: '먼저 시간표를 등록해 주세요.',
      // BE에는 CONSENT_REQUIRED 코드가 없어요. 전원 녹음 동의가 없거나, 회의가 SCHEDULED가 아니거나, 회의록이 이미 있으면
      // 회의 정리 시작(A048)이 모두 409 INVALID_STATE로 와요. 화면에서 상태·동의를 미리 막지만, 어긋났을 때를 위한 안내예요.
      INVALID_STATE: '지금은 이 작업을 할 수 없어요. 참석자 전원이 녹음에 동의했는지, 회의가 이미 정리 중이거나 끝나지 않았는지 확인해 주세요.',
      // 회의 정리 job이 실패했을 때의 errorCode(RecordingPipeline). 프롬프트·스택은 서버가 숨겨서 코드만 와요.
      NO_VALID_CONTENT: '녹음에서 회의 내용을 찾지 못했어요. 소리가 잘 담겼는지 확인하고 다른 파일로 다시 올려 주세요.',
      DEPENDENCY_UNAVAILABLE: '회의 정리 서비스가 잠시 응답하지 않아요. 잠시 후 다시 시도해 주세요.',
      INTERNAL_ERROR: '회의를 정리하다 문제가 생겼어요. 잠시 후 다시 시도해 주세요.',
      FILE_TOO_LARGE: '파일이 너무 커요.',
      UNSUPPORTED_FILE_TYPE: '지원하지 않는 파일 형식이에요.',
      EXTRACTION_FAILED: '내용을 읽지 못했어요. 직접 입력해 주세요.',
    };
    return byCode[e.code] ?? e.message;
  }
  return '잠시 후 다시 시도해 주세요.';
}

/**
 * 회의 정리(5-4) 전용 오류 문구. 공통 errorMessage와 다른 점은 EXTRACTION_FAILED예요.
 * 공통 문구는 "직접 입력해 주세요"(시간표·과제 읽기용)인데, 회의 정리 job의 manualEntryAvailable은 BE에서 항상 false라
 * 직접 입력 안내를 하면 안 돼요. 그래서 회의 정리에서는 다시 시도를 권해요.
 */
export function recordingErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.code === 'EXTRACTION_FAILED') return '회의 내용을 정리하지 못했어요. 다시 시도해 주세요.';
  return errorMessage(e);
}
