// 3-5 방 홈 보강 테스트(시연 모드): 방 진행률(F-04), 고충 처리 시각 설정(F-13), 기여 기록 리포트 진입(8번 시연).
// 시연 데이터의 '나'(m1)는 방장이라, 방장이 아닌 경우는 역할을 잠시 MEMBER 로 바꿨다가 되돌려요.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../mocks/db';
import { useRoom } from '../data/hooks';
import { RoomHome } from './Rooms';
import { renderScreen } from '../test/render';

const me = () => db.members.r1.find((m) => m.id === 'm1')!;
let savedRole: string;
let savedRoom: string;
beforeEach(() => {
  window.location.hash = '#/start';
  localStorage.clear();
  savedRole = me().role;
  savedRoom = JSON.stringify(db.rooms[0]);
});
afterEach(() => {
  me().role = savedRole as never;
  db.rooms[0] = JSON.parse(savedRoom);
});

/** 같은 QueryClient 의 ['room', id] 캐시를 읽는 곳(6-6 승인 카드가 쓰는 것과 같은 훅)이 바뀐 값을 보는지 확인하는 탐침이에요. */
function BatchTimeProbe() {
  const room = useRoom('r1');
  return <output data-testid="probe">{room.data?.complaintBatchTime}</output>;
}

describe('A) 방 진행률(F-04)', () => {
  it('방 전체 진행률(%)을 진행 상황 카드에 막대와 숫자로 보여줘요', async () => {
    renderScreen(<RoomHome roomId="r1" />);
    const bar = await screen.findByRole('progressbar', { name: '방 진행률' });
    expect(bar.getAttribute('aria-valuenow')).toBe('62');
    expect(screen.getByText('62%')).toBeTruthy();
  });
});

describe('B) 고충 처리 시각 설정(F-13)', () => {
  it('방장에게는 현재 시각과 변경 버튼이 보여요', async () => {
    me().role = 'OWNER';
    renderScreen(<RoomHome roomId="r1" />);
    expect(await screen.findByText(/고충 처리 시각/)).toBeTruthy();
    expect(screen.getByText('21:00')).toBeTruthy();
    expect(screen.getByRole('button', { name: '고충 처리 시각 변경' })).toBeTruthy();
  });

  it('방장이 아니면 이 항목이 아예 없어요', async () => {
    me().role = 'MEMBER';
    renderScreen(<RoomHome roomId="r1" />);
    await screen.findByRole('progressbar', { name: '방 진행률' });
    await waitFor(() => expect(screen.queryByText(/고충 처리 시각/)).toBeNull());
  });

  it('시각을 바꿔 저장하면 방 정보(version 포함)가 갱신되고 같은 방 캐시를 보는 곳에도 바로 반영돼요', async () => {
    me().role = 'OWNER';
    renderScreen(<><RoomHome roomId="r1" /><BatchTimeProbe /></>);
    fireEvent.click(await screen.findByRole('button', { name: '고충 처리 시각 변경' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('처리 시각'), { target: { value: '22:30' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('22:30'));
    // 방 홈의 설정 줄과 탐침, 두 곳 모두에 보여요.
    expect(screen.getAllByText('22:30')).toHaveLength(2);
    expect(db.rooms[0].complaintBatchTime).toBe('22:30');
    expect(db.rooms[0].version).toBe(2);
  });

  it('시각을 비우면 저장 버튼이 막혀요', async () => {
    me().role = 'OWNER';
    renderScreen(<RoomHome roomId="r1" />);
    fireEvent.click(await screen.findByRole('button', { name: '고충 처리 시각 변경' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('처리 시각'), { target: { value: '' } });
    expect((within(dialog).getByRole('button', { name: '저장' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('C) 기여 기록 리포트 진입(시연 8번)', () => {
  it('시연 모드에서는 누르면 바로 7-2 리포트가 열려요', async () => {
    renderScreen(<RoomHome roomId="r1" />);
    fireEvent.click(await screen.findByRole('button', { name: /기여 기록 리포트/ }));
    expect(window.location.hash).toBe(`#/rooms/r1/reports/${db.report.id}`);
  });
});
