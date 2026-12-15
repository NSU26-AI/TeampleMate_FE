// BE가 방장·담당자에게만 허용하는 동작을 FE가 미리 막는지 확인한다(눌렀다가 403 이 나지 않게).
// - A051 회의록 확정: 방장만(MinutesConfirmService: actor.owner() 아니면 FORBIDDEN)
// - A061·A062 단계 추가·체크: 현재 담당자 또는 방장만(TaskEditGuard.lockForEdit)
// 시연 데이터의 '나'(m1)는 방장이라, 테스트에서 역할을 잠시 MEMBER 로 바꿨다가 되돌려요.
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../api/endpoints';
import { db } from '../mocks/db';
import { Minutes } from '../screens/Meetings';
import { TaskDetail } from '../screens/Tasks';
import { renderScreen } from './render';

const me = () => db.members.r1.find((m) => m.id === 'm1')!;
let savedRole: string;
beforeEach(() => {
  window.location.hash = '#/start';
  savedRole = me().role;
});
afterEach(() => {
  me().role = savedRole as never;
  vi.restoreAllMocks();
});

describe('5-5 회의록 확정은 방장만', () => {
  it('방장이 아니면 확정 버튼 대신 안내가 보이고 확정 API 를 부르지 않는다', async () => {
    me().role = 'MEMBER';
    const confirm = vi.spyOn(api, 'confirmMinutes');
    renderScreen(<Minutes roomId="r1" meetingId="mt1" />);
    const btn = await screen.findByRole('button', { name: /방장이 회의록을 확정하면/ });
    expect((btn as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(btn);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('방장이면 "할 일 배분안 보기"가 보인다', async () => {
    me().role = 'OWNER';
    renderScreen(<Minutes roomId="r1" meetingId="mt1" />);
    expect(await screen.findByRole('button', { name: '할 일 배분안 보기' })).toBeTruthy();
  });
});

describe('6-3 단계 체크·추가는 담당자 또는 방장만', () => {
  it('남의 할 일이고 내가 방장이 아니면 단계 체크가 막히고 "+ 단계 추가"가 없다', async () => {
    me().role = 'MEMBER';
    renderScreen(<TaskDetail roomId="r1" taskId="t2" />); // t2 담당자는 m3
    const step = await screen.findByRole('button', { name: /와이어프레임/ });
    expect((step as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText('+ 단계 추가')).toBeNull();
  });

  it('방장이면 남의 할 일도 단계를 체크하고 추가할 수 있다', async () => {
    me().role = 'OWNER';
    renderScreen(<TaskDetail roomId="r1" taskId="t2" />);
    const step = await screen.findByRole('button', { name: /와이어프레임/ });
    expect((step as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByText('+ 단계 추가')).toBeTruthy();
  });

  it('내 할 일이면 방장이 아니어도 단계를 체크할 수 있다', async () => {
    me().role = 'MEMBER';
    renderScreen(<TaskDetail roomId="r1" taskId="t1" />); // t1 담당자는 m1(나)
    const step = await screen.findByRole('button', { name: /API 목록 정리/ });
    expect((step as HTMLButtonElement).disabled).toBe(false);
  });
});
