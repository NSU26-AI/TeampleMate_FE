// 회의 녹음 정리(5-4)의 데이터 흐름 테스트.
// 실제 서버 모드(VITE_API_BASE_URL이 있는 상태)에서만 의미가 있어서, 모듈을 새로 불러오며 환경 값을 켜요.
// (hooks.ts의 live 값은 파일을 처음 불러올 때 한 번 정해지기 때문이에요.)
//
// BE 사실(RecordingPipeline / JobQueryService):
// - Job 응답에는 진행률이 없고 status는 QUEUED/RUNNING/SUCCEEDED/FAILED예요.
// - 공개 stage는 CONVERT, STT, EXTRACT, ASSIGN 뿐이고 QUEUED면 null이에요.
// - 정리가 실패하면 BE가 job을 FAILED로 닫고 회의를 SCHEDULED로 되돌려요. 재시도는 A048을 같은 파일로 다시 호출하는 거예요.
//   (A011 /jobs/{id}/retries는 BE가 TIMETABLE_PARSE 작업만 받아서 회의 작업은 404예요.)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Job } from '../api/types';

type Hooks = typeof import('../data/hooks');
type Endpoints = typeof import('../api/endpoints');
type Client = typeof import('../api/client');

let hooks: Hooks;
let endpoints: Endpoints;
let client: Client;

const job = (over: Partial<Job>): Job => ({
  id: '7',
  kind: 'MEETING_PROCESS',
  status: 'RUNNING',
  stage: null,
  resourceType: 'MEETING',
  resourceId: '1',
  errorCode: null,
  manualEntryAvailable: false,
  ...over,
});

/** GET /jobs/{id} 응답을 순서대로 돌려주는 fetch 대역 */
function stubJobs(...seq: Job[]) {
  const queue = [...seq];
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(queue.length > 1 ? queue.shift() : queue[0]), { status: 200, headers: { 'Content-Type': 'application/json' } })),
  );
}

beforeEach(async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test');
  vi.resetModules();
  hooks = await import('../data/hooks');
  endpoints = await import('../api/endpoints');
  client = await import('../api/client');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const file = () => new File(['x'], '회의.m4a', { type: 'audio/mp4' });
// pollAfterMs: 0 이라 폴링 대기 없이 바로 확인해요.
const accepted = { jobId: '7', status: 'QUEUED', pollAfterMs: 0 };

describe('recordingStageIndex: BE 공개 stage -> 5-4 화면 단계(0 올리기, 1 받아쓰기, 2 정리, 3 배분)', () => {
  it('QUEUED(null)·CONVERT·STT는 받아쓰기 단계, EXTRACT는 정리, ASSIGN은 배분', () => {
    expect(hooks.recordingStageIndex(job({ stage: null }))).toBe(1);
    expect(hooks.recordingStageIndex(job({ stage: 'CONVERT' }))).toBe(1);
    expect(hooks.recordingStageIndex(job({ stage: 'STT' }))).toBe(1);
    expect(hooks.recordingStageIndex(job({ stage: 'EXTRACT' }))).toBe(2);
    expect(hooks.recordingStageIndex(job({ stage: 'ASSIGN' }))).toBe(3);
  });
  it('옛 값(EXTRACTING/ASSIGNING)은 BE가 안 쓰므로 받아쓰기 단계로 둬요', () => {
    expect(hooks.recordingStageIndex(job({ stage: 'EXTRACTING' }))).toBe(1);
  });
});

describe('processRecording (실제 서버 모드)', () => {
  it('진행 중 stage를 화면 단계로 알려 주고, 성공하면 끝나요', async () => {
    vi.spyOn(endpoints.api, 'uploadFile').mockResolvedValue({ id: '5' } as never);
    vi.spyOn(endpoints.api, 'startRecordingProcess').mockResolvedValue(accepted as never);
    stubJobs(job({ stage: 'STT' }), job({ stage: 'EXTRACT' }), job({ stage: 'ASSIGN' }), job({ status: 'SUCCEEDED', stage: 'ASSIGN' }));
    const stages: number[] = [];
    await hooks.processRecording('1', '1', file(), (s) => stages.push(s));
    expect(stages).toContain(1);
    expect(stages).toContain(2);
    expect(stages[stages.length - 1]).toBe(3);
  });

  it('job이 FAILED면 성공으로 넘기지 않고 오류(errorCode)를 던져요', async () => {
    vi.spyOn(endpoints.api, 'uploadFile').mockResolvedValue({ id: '5' } as never);
    vi.spyOn(endpoints.api, 'startRecordingProcess').mockResolvedValue(accepted as never);
    stubJobs(job({ status: 'FAILED', stage: 'EXTRACT', errorCode: 'EXTRACTION_FAILED' }));
    const err = await hooks.processRecording('1', '1', file(), () => undefined).catch((e) => e);
    expect(err).toBeInstanceOf(hooks.JobFailedError);
    expect(err.code).toBe('EXTRACTION_FAILED');
    expect(err.jobId).toBe('7');
  });

  it('다시 시도하면 이미 올린 파일은 다시 올리지 않고 같은 fileId로 A048만 다시 불러요', async () => {
    const upload = vi.spyOn(endpoints.api, 'uploadFile').mockResolvedValue({ id: '5' } as never);
    const start = vi.spyOn(endpoints.api, 'startRecordingProcess').mockResolvedValue(accepted as never);
    stubJobs(job({ status: 'FAILED', errorCode: 'DEPENDENCY_UNAVAILABLE' }));
    const f = file();
    await hooks.processRecording('1', '1', f, () => undefined).catch(() => undefined);
    stubJobs(job({ status: 'SUCCEEDED', stage: 'ASSIGN' }));
    await hooks.processRecording('1', '1', f, () => undefined);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledTimes(2);
    expect(start).toHaveBeenLastCalledWith('1', '1', { fileId: '5' });
  });

  it('새로고침으로 파일을 잃었으면 가짜 진행 대신 RECORDING_FILE_LOST 오류를 던지고 서버를 부르지 않아요', async () => {
    const upload = vi.spyOn(endpoints.api, 'uploadFile');
    const start = vi.spyOn(endpoints.api, 'startRecordingProcess');
    const err = await hooks.processRecording('1', '1', null, () => undefined).catch((e) => e);
    expect(err).toBeInstanceOf(client.ApiError);
    expect(err.code).toBe('RECORDING_FILE_LOST');
    expect(upload).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
  });
});

describe('errorMessage: 회의 정리 오류 코드의 한국어 안내', () => {
  it.each(['NO_VALID_CONTENT', 'DEPENDENCY_UNAVAILABLE', 'INTERNAL_ERROR', 'INVALID_STATE'])('%s는 서버 원문 대신 한국어 안내', (code) => {
    const msg = client.errorMessage(new client.ApiError(409, { code, message: 'raw-server-message' }));
    expect(msg).not.toBe('raw-server-message');
    expect(msg).toMatch(/[가-힣]/);
  });
  it('INVALID_STATE는 전원 녹음 동의를 안내해요(BE에 없는 CONSENT_REQUIRED가 아니라)', () => {
    expect(client.errorMessage(new client.ApiError(409, { code: 'INVALID_STATE' }))).toMatch(/동의/);
  });
  it('회의 정리 실패 안내(recordingErrorMessage)는 수동 입력을 권하지 않아요(manualEntryAvailable은 항상 false)', () => {
    const msg = client.recordingErrorMessage(new client.ApiError(0, { code: 'EXTRACTION_FAILED' }));
    expect(msg).toMatch(/[가-힣]/);
    expect(msg).not.toMatch(/직접 입력/);
  });
});
