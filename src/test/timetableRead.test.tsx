// 2-2 읽기 실패 복구와 2-3 확정 본문 테스트. 실제 API 모드(USE_MOCK=false)에서 api 함수를 가짜로 바꿔 확인해요.
// - 읽기 작업이 FAILED면 "다시 읽기"(A011)로 같은 사진을 다시 읽을 수 있어야 해요.
// - "직접 입력하기"는 실패한 작업의 resourceId(초안 시간표 ID)를 기억해서 그 초안(A014)을 열어요.
// - 확정(A015) 본문의 칸에는 id가 없어야 해요(BE가 정의되지 않은 필드는 400으로 거절해요).
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as T from '../api/types';

// 이 파일에서는 실제 서버 모드로 동작하게 하고, 작업 대기(waitForJob)만 가짜로 바꿔요.
vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/client')>()),
  USE_MOCK: false,
  waitForJob: vi.fn(),
}));

import { waitForJob } from '../api/client';
import { api } from '../api/endpoints';
import { TIMETABLE_DRAFT_KEY } from '../data/hooks';
import { TimetableReading, TimetableReview, TimetableUpload } from '../screens/Onboarding';
import { ToastHost, resetToast } from '../components/ui';
import { termRange } from '../lib/date';
import { today } from '../lib/date';
import { COMING_SOON_MESSAGE } from '../lib/messages';

const failedJob: T.Job = { id: 'j1', kind: 'TIMETABLE_PARSE', status: 'FAILED', stage: 'EXTRACT', resourceType: 'TIMETABLE', resourceId: '77', errorCode: 'EXTRACTION_FAILED', manualEntryAvailable: true };
const okJob: T.Job = { ...failedJob, id: 'j2', status: 'SUCCEEDED', errorCode: null, manualEntryAvailable: false };

function setup(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

let fileSeq = 0;
beforeEach(() => {
  window.location.hash = '#/start';
  sessionStorage.clear();
  // 읽기 요청이 사진마다 하나로 합쳐지므로(dedupe) 테스트마다 다른 파일 ID를 써요.
  sessionStorage.setItem('tm.timetableFile', `f${++fileSeq}`);
  vi.spyOn(api, 'startTimetableRead').mockResolvedValue({ jobId: 'j1', status: 'QUEUED', pollAfterMs: 2000 });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(waitForJob).mockReset();
});

describe('2-2 읽기 실패', () => {
  it('"다시 읽기"를 누르면 실패한 작업을 재시도(A011)하고, 성공하면 확인 화면으로 가요', async () => {
    vi.mocked(waitForJob).mockResolvedValueOnce(failedJob).mockResolvedValueOnce(okJob);
    const retry = vi.spyOn(api, 'retryJob').mockResolvedValue({ jobId: 'j2', status: 'QUEUED', pollAfterMs: 2000 });
    setup(<TimetableReading />);

    fireEvent.click(await screen.findByRole('button', { name: '다시 읽기' }));
    expect(retry).toHaveBeenCalledWith('j1');
    // 재시도한 새 작업(j2)을 다시 기다려요.
    await waitFor(() => expect(waitForJob).toHaveBeenCalledTimes(2));
    expect(vi.mocked(waitForJob).mock.calls[1][0]).toMatchObject({ jobId: 'j2' });
    // 링이 다 차는 걸 보여준 뒤(약 0.9초) 확인 화면으로 가요.
    await waitFor(() => expect(window.location.hash).toBe('#/timetable/review'), { timeout: 3000 });
    expect(sessionStorage.getItem(TIMETABLE_DRAFT_KEY)).toBe('77');
  });

  it('다시 읽기도 실패하면 다시 실패 화면이 나오고 또 다시 시도할 수 있어요', async () => {
    vi.mocked(waitForJob).mockResolvedValueOnce(failedJob).mockResolvedValueOnce({ ...failedJob, id: 'j2' });
    const retry = vi.spyOn(api, 'retryJob').mockResolvedValue({ jobId: 'j2', status: 'QUEUED', pollAfterMs: 2000 });
    setup(<TimetableReading />);
    fireEvent.click(await screen.findByRole('button', { name: '다시 읽기' }));
    await waitFor(() => expect(retry).toHaveBeenCalledTimes(1));
    // 두 번째 시도의 실패 화면에서도 버튼이 다시 나와요(이번엔 방금 실패한 j2를 재시도해요).
    retry.mockResolvedValueOnce({ jobId: 'j3', status: 'QUEUED', pollAfterMs: 2000 });
    vi.mocked(waitForJob).mockResolvedValueOnce(okJob);
    await waitFor(() => expect(waitForJob).toHaveBeenCalledTimes(2));
    fireEvent.click(await screen.findByRole('button', { name: '다시 읽기' }));
    await waitFor(() => expect(retry).toHaveBeenLastCalledWith('j2'));
  });

  it('"직접 입력하기"는 실패한 작업의 초안 시간표 ID를 기억하고 확인 화면으로 가요', async () => {
    vi.mocked(waitForJob).mockResolvedValueOnce(failedJob);
    setup(<TimetableReading />);
    fireEvent.click(await screen.findByRole('button', { name: '직접 입력하기' }));
    expect(sessionStorage.getItem(TIMETABLE_DRAFT_KEY)).toBe('77');
    expect(window.location.hash).toBe('#/timetable/review');
  });
});

describe('2-3 확정 본문', () => {
  it('저장할 때 칸의 id(임시 id 포함)를 빼고, WEEKLY 필수 필드를 채워 보내요', async () => {
    sessionStorage.setItem(TIMETABLE_DRAFT_KEY, '77');
    const draft: T.Timetable = {
      id: '77', state: 'DRAFT', version: 1,
      events: [
        { id: '501', kind: 'CLASS', title: '자료구조', recurrence: 'WEEKLY', dayOfWeek: 1, startTime: '09:00', endTime: '10:30', timezone: 'Asia/Seoul' },
        // 직접 추가한 칸(임시 id, 강의실 없음)
        { id: 'new-1', kind: 'CLASS', title: '운영체제', recurrence: 'WEEKLY', dayOfWeek: 5, startTime: '13:00', endTime: '14:30', timezone: 'Asia/Seoul' },
      ],
    };
    vi.spyOn(api, 'timetable').mockResolvedValue(draft);
    vi.spyOn(api, 'scheduleEvents').mockResolvedValue([]);
    const confirm = vi.spyOn(api, 'confirmTimetable').mockResolvedValue({ ...draft, state: 'CONFIRMED', version: 2 });
    setup(<TimetableReview />);

    fireEvent.click(await screen.findByRole('button', { name: '이대로 저장하기' }));
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    const [id, body] = confirm.mock.calls[0];
    expect(id).toBe('77');
    expect(body.version).toBe(1);
    expect(body.events).toHaveLength(2);
    for (const e of body.events) {
      expect(e).not.toHaveProperty('id');
      expect(e.validFrom).toBeTruthy();
      expect(e.validUntil).toBeTruthy();
    }
  });

  it('반복 기간은 하드코딩이 아니라 확정하는 날부터 15주예요(기간이 없는 칸만 채워요)', async () => {
    sessionStorage.setItem(TIMETABLE_DRAFT_KEY, '77');
    const draft: T.Timetable = {
      id: '77', state: 'DRAFT', version: 1,
      events: [
        { id: '501', kind: 'CLASS', title: '자료구조', recurrence: 'WEEKLY', dayOfWeek: 1, startTime: '09:00', endTime: '10:30', timezone: 'Asia/Seoul' },
      ],
    };
    vi.spyOn(api, 'timetable').mockResolvedValue(draft);
    vi.spyOn(api, 'scheduleEvents').mockResolvedValue([]);
    const confirm = vi.spyOn(api, 'confirmTimetable').mockResolvedValue({ ...draft, state: 'CONFIRMED', version: 2 });
    setup(<TimetableReview />);

    fireEvent.click(await screen.findByRole('button', { name: '이대로 저장하기' }));
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    const [, body] = confirm.mock.calls[0];
    const expected = termRange(today());
    expect(body.events[0].validFrom).toBe(expected.validFrom);
    expect(body.events[0].validUntil).toBe(expected.validUntil);
    // 예전 하드코딩 값이 아니에요.
    expect(body.events[0].validFrom).not.toBe('2026-09-01');
    expect(body.events[0].validUntil).not.toBe('2026-12-21');
  });
});

describe('2-1 사진 없이 직접 입력', () => {
  it('눌러도 이동하지 않고 안내 토스트만 떠요(API 호출 없음)', async () => {
    const start = vi.spyOn(api, 'startTimetableRead');
    start.mockClear();
    const timetable = vi.spyOn(api, 'timetable');
    // 토스트 문구를 그리는 ToastHost를 같이 렌더해요.
    resetToast();
    setup(<><TimetableUpload /><ToastHost /></>);
    fireEvent.click(await screen.findByRole('button', { name: '사진 없이 직접 입력할게요' }));
    expect(screen.getByText(COMING_SOON_MESSAGE)).toHaveAttribute('role', 'status');
    expect(window.location.hash).toBe('#/start');
    expect(start).not.toHaveBeenCalled();
    expect(timetable).not.toHaveBeenCalled();
  });
});
