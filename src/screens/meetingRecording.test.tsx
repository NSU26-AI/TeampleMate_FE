// 회의 시작 전(5-1)과 회의 정리 중(5-4) 화면 테스트.
// 시연 모드(USE_MOCK)의 시연용 데이터(mocks/db.ts)로 화면을 그려 확인해요. 시연 데이터의 '오늘'은 2026-11-22이고
// 회의는 11/25 15:00 이에요. 회의 상태는 BE 값(SCHEDULED)을 써요.
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { db } from '../mocks/db';
import { renderScreen } from '../test/render';

// 5-4는 processRecording(업로드·폴링)을 대역으로 바꿔서 화면 반응만 확인해요(실제 흐름은 data/recording.test.ts).
const processRecording = vi.fn();
vi.mock('../data/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../data/hooks')>()),
  processRecording: (...a: unknown[]) => processRecording(...a),
}));
import { MeetingProcessing, MeetingStart } from './Meetings';

const snapshot = () => ({ meeting: { ...db.meetings.r1[0] }, parts: db.participants.map((p) => ({ ...p })) });
let saved: ReturnType<typeof snapshot>;
beforeEach(() => {
  saved = snapshot();
  window.location.hash = '#/start';
  processRecording.mockReset();
});
afterEach(() => {
  Object.assign(db.meetings.r1[0], saved.meeting);
  db.participants.forEach((p, i) => Object.assign(p, saved.parts[i]));
});

describe('5-1 회의 시작 전', () => {
  it('"오늘"을 하드코딩하지 않고 회의 날짜(11/25)를 보여 줘요', async () => {
    renderScreen(<MeetingStart roomId="r1" meetingId="m1" />);
    const main = (await screen.findByText(/15:00 · 3공학관/)).textContent ?? '';
    expect(main).toMatch(/11\/25/);
    expect(main).not.toMatch(/오늘/);
  });

  it('도착 체크와 녹음 동의는 서로 독립이라, 도착 전이어도 녹음 동의 버튼이 보여요', async () => {
    const me = db.participants[0];
    me.arrivedAt = null;
    me.recordingConsented = false;
    renderScreen(<MeetingStart roomId="r1" meetingId="m1" />);
    expect(await screen.findByRole('button', { name: '녹음 동의' })).toBeInTheDocument();
    // 도착 체크 버튼(글자 버튼과 왼쪽 체크칸)도 그대로 있어요.
    expect(screen.getAllByRole('button', { name: '도착 체크' }).length).toBeGreaterThan(0);
  });

  it('도착 체크를 했어도 아직 동의 전이면 녹음 동의 버튼이 보여요', async () => {
    db.participants[0].recordingConsented = false;
    renderScreen(<MeetingStart roomId="r1" meetingId="m1" />);
    expect(await screen.findByRole('button', { name: '녹음 동의' })).toBeInTheDocument();
  });

  it('회의가 SCHEDULED가 아니면(A048은 SCHEDULED만 받아요) 올리기 버튼을 막고 이유를 안내해요', async () => {
    db.participants.forEach((p) => (p.recordingConsented = true));
    db.meetings.r1[0].status = 'PROCESSING';
    renderScreen(<MeetingStart roomId="r1" meetingId="m1" />);
    const btn = await screen.findByRole('button', { name: /녹음 파일 올리기/ });
    await waitFor(() => expect(btn).toBeDisabled());
    expect(screen.getByText(/지금 정리 중이에요/)).toBeInTheDocument();
  });

  it('SCHEDULED이고 전원 동의면 올리기 버튼이 켜져요', async () => {
    db.participants.forEach((p) => (p.recordingConsented = true));
    db.meetings.r1[0].status = 'SCHEDULED';
    renderScreen(<MeetingStart roomId="r1" meetingId="m1" />);
    const btn = await screen.findByRole('button', { name: /녹음 파일 올리기/ });
    await waitFor(() => expect(btn).toBeEnabled());
  });
});

describe('5-4 회의 정리 중', () => {
  it('정리 job이 실패하면 회의록으로 가지 않고 안내와 "다시 시도"를 보여 줘요', async () => {
    processRecording.mockRejectedValueOnce(new ApiError(0, { code: 'DEPENDENCY_UNAVAILABLE' }));
    renderScreen(<MeetingProcessing roomId="r1" meetingId="m1" />);
    expect(await screen.findByText('회의록을 만들지 못했어요')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/start');
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });

  it('"다시 시도"를 누르면 정리를 다시 시작하고, 성공하면 회의록으로 가요', async () => {
    processRecording.mockRejectedValueOnce(new ApiError(0, { code: 'INTERNAL_ERROR' })).mockResolvedValueOnce(undefined);
    renderScreen(<MeetingProcessing roomId="r1" meetingId="m1" />);
    fireEvent.click(await screen.findByRole('button', { name: '다시 시도' }));
    await waitFor(() => expect(processRecording).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(window.location.hash).toBe('#/rooms/r1/meetings/m1/minutes'));
  });

  it('새로고침으로 파일을 잃었으면(RECORDING_FILE_LOST) 5-1로 돌아가는 안내를 보여 줘요', async () => {
    processRecording.mockRejectedValueOnce(new ApiError(0, { code: 'RECORDING_FILE_LOST', message: '파일을 잃었어요' }));
    renderScreen(<MeetingProcessing roomId="r1" meetingId="m1" />);
    const back = await screen.findByRole('button', { name: /회의 시작 화면으로/ });
    fireEvent.click(back);
    expect(window.location.hash).toBe('#/rooms/r1/meetings/m1/start');
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull();
  });

  it('진행 단계 번호(stage)를 화면 단계에 반영해요', async () => {
    processRecording.mockImplementation((_r, _m, _f, onProgress: (s: number, p: number) => void) => {
      onProgress(2, 60);
      return new Promise(() => undefined);
    });
    renderScreen(<MeetingProcessing roomId="r1" meetingId="m1" />);
    const now = await screen.findByText('결정·할 일 정리');
    await waitFor(() => expect(now.closest('li')?.className).toMatch(/--now/));
  });
});

// ── 홈(3-5) 다음 회의 카드 ─────────────────────────────
// BE: 투표가 끝나면 status는 VOTING인 채로 startsAt만 채워지고, 방장이 확정(A042)해야 SCHEDULED가 돼요.
// 그래서 startsAt이 있다고 바로 5-1(회의 시작 전)로 보내면 확정 전 회의가 녹음 화면으로 가요.
import { RoomHome } from './Rooms';

describe('홈 다음 회의 카드', () => {
  const href = async () => (await screen.findByText(/다음 회의/)).closest('.card')?.querySelector('a')?.getAttribute('href') ?? null;
  const setOwner = (owner: boolean) => {
    const prev = db.members.r1.map((m) => m.role);
    // 시연 데이터에서 '나'는 m1이에요. 방장 여부만 바꿔요.
    db.members.r1.forEach((m) => (m.role = owner && m.id === 'm1' ? 'OWNER' : 'MEMBER'));
    return () => db.members.r1.forEach((m, i) => (m.role = prev[i]));
  };

  it('SCHEDULED면 회의 시작 전(5-1)으로 이어져요', async () => {
    db.meetings.r1[0].status = 'SCHEDULED';
    renderScreen(<RoomHome roomId="r1" />);
    expect(await href()).toBe('#/rooms/r1/meetings/m1/start');
  });

  it('VOTING + startsAt이고 방장이면 확정 화면으로 이어져요', async () => {
    const restore = setOwner(true);
    db.meetings.r1[0].status = 'VOTING';
    try {
      renderScreen(<RoomHome roomId="r1" />);
      expect(await href()).toBe('#/rooms/r1/meetings/m1/confirmed');
    } finally {
      restore();
    }
  });

  it('VOTING + startsAt이고 방장이 아니면 5-1로 보내지 않고 확정 대기 안내를 보여요', async () => {
    const restore = setOwner(false);
    db.meetings.r1[0].status = 'VOTING';
    try {
      renderScreen(<RoomHome roomId="r1" />);
      expect(await screen.findByText(/방장이 확정/)).toBeInTheDocument();
      // 링크 자체가 없어야 해요(5-1로 가는 길을 열지 않아요).
      expect(await href()).toBeNull();
    } finally {
      restore();
    }
  });
});
