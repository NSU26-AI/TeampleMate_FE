// 비P0 진입점 테스트: 눌러도 화면이 옮겨지지 않고(hash 그대로), 비P0 API도 부르지 않고, 안내 문구만 떠요.
// 시연 모드(USE_MOCK)에서 시연용 데이터로 화면을 그려 확인해요.
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../api/endpoints';
import { db } from '../mocks/db';
import { COMING_SOON_MESSAGE } from '../lib/messages';
import { TimetableReview } from '../screens/Onboarding';
import { ProfileSetup } from '../screens/ProfileSetup';
import { RoomHome, RoomNew } from '../screens/Rooms';
import { MeetingStart, Minutes } from '../screens/Meetings';
import { ReportScreen } from '../screens/Wrapup';
import { renderScreen } from './render';

// 화면 이동은 location.hash를 바꾸므로, 시작 hash와 같은지로 "이동 안 함"을 확인해요.
const START_HASH = '#/start';

// 비P0 API 함수 전부를 감시해요(호출되면 안 돼요). 호출 횟수는 마지막에 한꺼번에 확인해요.
const FORBIDDEN = [
  'importAssignment',
  'generatePlan',
  'confirmAssignment',
  'confirmPlan',
  'addScheduleEvent',
  'updateScheduleEvent',
  'deleteScheduleEvent',
  'runReadinessCheck',
  'respondDevilCard',
  'subscribePush',
  'pushPublicKey',
] as const;
let spies: ReturnType<typeof vi.spyOn>[] = [];
let requestPermission: ReturnType<typeof vi.fn>;

beforeEach(() => {
  window.location.hash = START_HASH;
  spies = FORBIDDEN.map((name) => vi.spyOn(api, name as never));
  // 웹 푸시 권한 창이 뜨면 안 돼요.
  requestPermission = vi.fn().mockResolvedValue('granted');
  vi.stubGlobal('Notification', { requestPermission });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** 안내 문구가 떴고, 이동도 없고, 비P0 API 호출도 없는지 한꺼번에 확인해요. */
function expectOnlyComingSoon() {
  // 화면 안의 안내 박스(Notice)도 role="status"일 수 있어서, 문구로 찾은 요소가 토스트(role=status)인지 확인해요.
  expect(screen.getByText(COMING_SOON_MESSAGE)).toHaveAttribute('role', 'status');
  expect(window.location.hash).toBe(START_HASH);
  for (const s of spies) expect(s).not.toHaveBeenCalled();
  expect(requestPermission).not.toHaveBeenCalled();
}

describe('비P0 진입점은 안내만 보여줘요', () => {
  it('2-3 "수업 외 일정" 행', async () => {
    renderScreen(<TimetableReview />);
    fireEvent.click(await screen.findByRole('button', { name: /수업 외 일정/ }));
    expectOnlyComingSoon();
  });

  it('3-2 "안내문 올리기"는 방을 만들지도 않고 이동하지도 않아요', async () => {
    const createRoom = vi.spyOn(api, 'createRoom');
    renderScreen(<RoomNew />);
    fireEvent.click(await screen.findByRole('button', { name: '안내문 올리기' }));
    expectOnlyComingSoon();
    expect(createRoom).not.toHaveBeenCalled();
  });

  it('3-5 방 홈의 "제출 전 점검" 띠(7-1 진입)', async () => {
    renderScreen(<RoomHome roomId="r1" />);
    fireEvent.click(await screen.findByRole('button', { name: /제출 전 점검/ }));
    expectOnlyComingSoon();
  });

  it('5-1 "앱으로 직접 녹음하기"(5-3 진입)', async () => {
    // 전원이 동의해야 이 버튼이 켜져요. 시연 데이터의 미동의자를 동의로 바꿔 둬요.
    const before = db.participants.map((p) => p.recordingConsented);
    db.participants.forEach((p) => (p.recordingConsented = true));
    try {
      renderScreen(<MeetingStart roomId="r1" meetingId="m1" />);
      const btn = await screen.findByRole('button', { name: /앱으로 직접 녹음하기/ });
      await waitFor(() => expect(btn).toBeEnabled());
      fireEvent.click(btn);
      expectOnlyComingSoon();
    } finally {
      db.participants.forEach((p, i) => (p.recordingConsented = before[i]));
    }
  });

  it('5-5 악마의 변호인 카드의 두 버튼', async () => {
    renderScreen(<Minutes roomId="r1" meetingId="m1" />);
    const dismiss = await screen.findByRole('button', { name: '괜찮아요, 그대로 가요' });
    fireEvent.click(dismiss);
    expectOnlyComingSoon();
    fireEvent.click(screen.getByRole('button', { name: '다음 회의 안건으로' }));
    expectOnlyComingSoon();
  });

  it('7-2 PDF 버튼은 전원이 확인하기 전에는 비활성이고, 확인한 뒤에는 누르면 안내만 떠요', async () => {
    // PRD F-16: 팀원 전원이 확인한 뒤에만 PDF를 만들 수 있어요.
    const before = db.report.members.map((m) => m.confirmed);
    db.report.members.forEach((m, i) => (m.confirmed = i === 0));
    try {
      const first = renderScreen(<ReportScreen roomId="r1" reportId="rp1" />);
      expect(await screen.findByRole('button', { name: /PDF/ })).toBeDisabled();
      first.unmount();

      db.report.members.forEach((m) => (m.confirmed = true));
      renderScreen(<ReportScreen roomId="r1" reportId="rp1" />);
      const pdf = await screen.findByRole('button', { name: /PDF/ });
      expect(pdf).toBeEnabled();
      fireEvent.click(pdf);
      expectOnlyComingSoon();
    } finally {
      db.report.members.forEach((m, i) => (m.confirmed = before[i]));
    }
  });

  it('1-2 알림 토글을 켜려고 하면 안내만 뜨고 켜지지 않아요', async () => {
    // 시연 데이터의 알림 값이 꺼진 상태에서 시작해요.
    const before = db.profile.notificationEnabled;
    db.profile.notificationEnabled = false;
    try {
      renderScreen(<ProfileSetup />);
      const toggle = await screen.findByRole('switch', { name: '알림 받기' });
      expect(toggle).toHaveAttribute('aria-checked', 'false');
      fireEvent.click(toggle);
      expectOnlyComingSoon();
      expect(toggle).toHaveAttribute('aria-checked', 'false');
    } finally {
      db.profile.notificationEnabled = before;
    }
  });

  it('1-2 저장해도 브라우저 알림 권한을 묻지 않아요', async () => {
    const before = db.profile.notificationEnabled;
    db.profile.notificationEnabled = false;
    try {
      renderScreen(<ProfileSetup />);
      fireEvent.click(await screen.findByRole('switch', { name: '알림 받기' }));
      fireEvent.click(screen.getByRole('button', { name: /다음/ }));
      await waitFor(() => expect(window.location.hash).toBe('#/timetable/upload'));
      expect(requestPermission).not.toHaveBeenCalled();
      for (const s of spies) expect(s).not.toHaveBeenCalled();
    } finally {
      db.profile.notificationEnabled = before;
    }
  });
});
