// 3-5 방 홈 보강 테스트(실서버 모드): 고충 처리 시각 저장 요청과 오류 안내(F-13), 기여 기록 리포트 진입 규칙(시연 8번).
// BE 사실(직접 확인): PATCH /rooms/{id} 는 version 필수·정의 안 된 필드 400·방장만 403·version 불일치 409,
// POST /rooms/{id}/reports 는 방장만 403·방 단계가 WRAP_UP/CLOSED 가 아니면 409 INVALID_STATE이고,
// 리포트 목록 조회 API 가 없어서 방장이 만든 reportId 는 만든 기기(localStorage)에서만 알 수 있어요.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api/client', async (importOriginal) => ({ ...(await importOriginal<typeof import('../api/client')>()), USE_MOCK: false }));

import { api } from '../api/endpoints';
import { ApiError } from '../api/client';
import type * as T from '../api/types';
import { RoomHome } from '../screens/Rooms';
import { ReportStart } from '../screens/Wrapup';
import { renderScreen } from './render';

const baseRoom: T.Room = {
  id: '1', name: '팀', deadlineAt: '2026-12-30T14:59:00Z', timezone: 'Asia/Seoul', phase: 'IN_PROGRESS', version: 3,
  progressPercent: 40, nextMeetingId: null, nextMilestoneId: null, complaintBatchTime: '21:00', isDemo: false,
};
const owner = { id: '11', nickname: '민영', status: 'ACTIVE', role: 'OWNER' } as T.Member;
const teammate = { ...owner, role: 'MEMBER' } as T.Member;

function setup(room: Partial<T.Room> = {}, me: T.Member = owner) {
  vi.spyOn(api, 'me').mockResolvedValue({ nickname: '민영' } as T.Profile);
  vi.spyOn(api, 'members').mockResolvedValue([me]);
  vi.spyOn(api, 'room').mockResolvedValue({ ...baseRoom, ...room });
  vi.spyOn(api, 'meetings').mockResolvedValue({ items: [], nextCursor: null } as never);
  vi.spyOn(api, 'tasks').mockResolvedValue({ items: [], nextCursor: null } as never);
  vi.spyOn(api, 'plan').mockRejectedValue(new Error('NOT_IN_BACKEND'));
  vi.spyOn(api, 'readiness').mockRejectedValue(new ApiError(501, { code: 'NOT_IN_BACKEND' }));
  vi.spyOn(api, 'messages').mockResolvedValue({ items: [], nextCursor: null } as never);
}
beforeEach(() => {
  vi.restoreAllMocks();
  window.location.hash = '#/start';
  localStorage.clear();
});

async function openSheet() {
  fireEvent.click(await screen.findByRole('button', { name: '고충 처리 시각 변경' }));
  return screen.getByRole('dialog');
}

describe('B) 고충 처리 시각 저장(실서버)', () => {
  it('version 과 complaintBatchTime 두 필드만 보내요(정의 안 된 필드는 BE 가 400)', async () => {
    setup();
    const saved = { ...baseRoom, version: 4, complaintBatchTime: '22:30' };
    // 저장 뒤 방 정보를 다시 불러오면 서버는 새 값을 돌려줘요.
    const update = vi.spyOn(api, 'updateRoom').mockImplementation(async () => { vi.mocked(api.room).mockResolvedValue(saved); return saved; });
    renderScreen(<RoomHome roomId="1" />);
    const dialog = await openSheet();
    fireEvent.change(within(dialog).getByLabelText('처리 시각'), { target: { value: '22:30' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update).toHaveBeenCalledWith('1', { version: 3, complaintBatchTime: '22:30' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('22:30')).toBeTruthy();
  });

  it('409 VERSION_CONFLICT 면 안내하고 방 정보를 다시 불러와 최신 version 으로 다시 저장할 수 있어요', async () => {
    setup();
    const update = vi.spyOn(api, 'updateRoom')
      .mockRejectedValueOnce(new ApiError(409, { code: 'VERSION_CONFLICT', message: 'x' }))
      .mockResolvedValueOnce({ ...baseRoom, version: 6, complaintBatchTime: '22:30' });
    const room = vi.mocked(api.room);
    renderScreen(<RoomHome roomId="1" />);
    const dialog = await openSheet();
    fireEvent.change(within(dialog).getByLabelText('처리 시각'), { target: { value: '22:30' } });
    // 그 사이 다른 기기에서 version 이 5 로 올랐다고 가정해요.
    room.mockResolvedValue({ ...baseRoom, version: 5 });
    const before = room.mock.calls.length;
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    expect(await within(dialog).findByText(/다른 팀원이 먼저 고쳤어요/)).toBeTruthy();
    await waitFor(() => expect(room.mock.calls.length).toBeGreaterThan(before));
    // 시트는 열려 있고 입력값도 그대로예요. 다시 저장하면 최신 version(5)으로 보내요.
    expect((within(dialog).getByLabelText('처리 시각') as HTMLInputElement).value).toBe('22:30');
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    expect(update.mock.calls[1][1]).toEqual({ version: 5, complaintBatchTime: '22:30' });
  });

  it('403 이면 방장만 바꿀 수 있다고 안내해요', async () => {
    setup();
    vi.spyOn(api, 'updateRoom').mockRejectedValue(new ApiError(403, { code: 'FORBIDDEN', message: 'forbidden' }));
    renderScreen(<RoomHome roomId="1" />);
    const dialog = await openSheet();
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    expect(await within(dialog).findByText(/방장만/)).toBeTruthy();
  });
});

describe('C) 기여 기록 리포트 진입(실서버)', () => {
  const band = () => screen.findByRole('button', { name: /기여 기록 리포트/ });

  it('방장이 기억한 reportId 가 없고 마무리 단계면 생성 화면으로 보내요', async () => {
    setup({ phase: 'WRAP_UP' });
    renderScreen(<RoomHome roomId="1" />);
    fireEvent.click(await band());
    expect(window.location.hash).toBe('#/rooms/1/report/new');
  });

  it('마무리 단계가 아니면 이동하지 않고 이유를 안내해요', async () => {
    setup({ phase: 'IN_PROGRESS' });
    renderScreen(<RoomHome roomId="1" />);
    fireEvent.click(await band());
    expect(window.location.hash).toBe('#/start');
    expect(screen.getByText(/마무리 단계가 되면 만들 수 있어요/)).toBeTruthy();
  });

  it('이 기기에서 만든 reportId 를 기억하고 있으면 단계와 상관없이 바로 열어요', async () => {
    setup({ phase: 'IN_PROGRESS' });
    localStorage.setItem('tm.reportIds', JSON.stringify({ '1': '77' }));
    renderScreen(<RoomHome roomId="1" />);
    fireEvent.click(await band());
    expect(window.location.hash).toBe('#/rooms/1/reports/77');
  });

  it('방장이 아닌 팀원은 알 방법이 없으면 이동하지 않고 안내해요(BE 에 목록·reportId 노출이 없어요)', async () => {
    setup({ phase: 'WRAP_UP' }, teammate);
    const create = vi.spyOn(api, 'createReport');
    renderScreen(<RoomHome roomId="1" />);
    fireEvent.click(await band());
    expect(window.location.hash).toBe('#/start');
    expect(screen.getByText(/방장이 만든 리포트를 이 기기에서는 찾을 수 없어요/)).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
  });

  it('생성 화면: 만들면 reportId 를 기억하고 7-2 로 가요', async () => {
    setup({ phase: 'WRAP_UP' });
    const create = vi.spyOn(api, 'createReport').mockResolvedValue({ id: '88' } as T.Report);
    renderScreen(<ReportStart roomId="1" standalone />);
    fireEvent.change(await screen.findByLabelText('과목명'), { target: { value: 'AI Agent' } });
    fireEvent.click(screen.getByRole('button', { name: '기여 기록 리포트 만들기' }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(Object.keys(create.mock.calls[0][1]).sort()).toEqual(['courseName', 'periodEnd', 'periodStart']);
    await waitFor(() => expect(window.location.hash).toBe('#/rooms/1/reports/88'));
    expect(JSON.parse(localStorage.getItem('tm.reportIds')!)).toEqual({ '1': '88' });
  });

  it('생성 화면: 409 INVALID_STATE 면 마무리 단계 안내를, 403 이면 방장 안내를 보여줘요', async () => {
    setup({ phase: 'WRAP_UP' });
    const create = vi.spyOn(api, 'createReport').mockRejectedValue(new ApiError(409, { code: 'INVALID_STATE', message: 'x' }));
    renderScreen(<ReportStart roomId="1" standalone />);
    fireEvent.change(await screen.findByLabelText('과목명'), { target: { value: 'AI Agent' } });
    fireEvent.click(screen.getByRole('button', { name: '기여 기록 리포트 만들기' }));
    expect(await screen.findByText(/마무리 단계가 되면 만들 수 있어요/)).toBeTruthy();
    create.mockRejectedValue(new ApiError(403, { code: 'FORBIDDEN', message: 'x' }));
    fireEvent.click(screen.getByRole('button', { name: '기여 기록 리포트 만들기' }));
    expect(await screen.findByText(/방장만 만들 수 있어요/)).toBeTruthy();
  });
});
