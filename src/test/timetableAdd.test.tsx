// 2-3·2-4 '수업 칸 추가' 테스트 (PRD F-02: "이렇게 읽었어요 화면에서 칸을 수정·추가·삭제할 수 있다").
// 시연 모드(USE_MOCK)에서 시연용 시간표(mocks/db.ts)로 화면을 그려 확인해요.
// 2-4 시트는 수정 때와 같은 시트를 '추가 모드'로 다시 써요(주소 /timetable/class/new).
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type * as T from '../api/types';
import { db } from '../mocks/db';
import { TimetableClassEdit, TimetableReview } from '../screens/Onboarding';

/** 화면 둘이 같은 캐시를 보도록 클라이언트를 직접 만들어요(2-3에서 고친 값이 2-4에도 보여야 해요). */
function setup(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return { client, ...view };
}

let savedEvents: T.ScheduleEvent[];
beforeEach(() => {
  window.location.hash = '#/start';
  savedEvents = db.timetable.events.map((e) => ({ ...e }));
});
afterEach(() => {
  db.timetable.events = savedEvents;
});

describe('2-3 확인 화면의 수업 칸 추가', () => {
  it('"수업 칸 추가" 버튼이 있고, 누르면 추가 시트(/timetable/class/new)로 가요', async () => {
    setup(<TimetableReview />);
    fireEvent.click(await screen.findByRole('button', { name: /수업 칸 추가/ }));
    expect(window.location.hash).toBe('#/timetable/class/new');
  });

  it('하나도 못 읽었어도(0개) 직접 채울 수 있게 안내하고 추가 버튼이 있어요', async () => {
    db.timetable.events = [];
    setup(<TimetableReview />);
    expect(await screen.findByText(/읽은 수업이 없어요/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /수업 칸 추가/ })).toBeEnabled();
    // 정말 수업이 없는 사람도 있으니 0개로도 저장할 수 있어요.
    expect(screen.getByRole('button', { name: '이대로 저장하기' })).toBeEnabled();
  });
});

describe('2-4 시트의 추가 모드', () => {
  it('제목이 "수업 칸 추가"이고 삭제 버튼이 없어요', async () => {
    setup(<TimetableClassEdit classId="new" />);
    expect(await screen.findByRole('dialog', { name: '수업 칸 추가' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '삭제' })).not.toBeInTheDocument();
  });

  it('과목명을 적어야 저장할 수 있고, 저장하면 새 CLASS 칸이 초안에 더해져요', async () => {
    const { client } = setup(<TimetableClassEdit classId="new" />);
    const save = await screen.findByRole('button', { name: '저장' });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText('과목명'), { target: { value: '운영체제' } });
    fireEvent.click(screen.getByRole('radio', { name: '금' }));
    fireEvent.change(screen.getByLabelText('시작'), { target: { value: '13:00' } });
    fireEvent.change(screen.getByLabelText('종료'), { target: { value: '14:30' } });
    expect(save).toBeEnabled();
    fireEvent.click(save);

    expect(window.location.hash).toBe('#/timetable/review');
    const events = client.getQueryData<T.Timetable>(['timetable'])!.events;
    expect(events).toHaveLength(db.timetable.events.length + 1);
    const added = events.find((e) => e.title === '운영체제')!;
    expect(added).toMatchObject({ kind: 'CLASS', recurrence: 'WEEKLY', dayOfWeek: 5, startTime: '13:00', endTime: '14:30', timezone: 'Asia/Seoul' });
    // 임시 id: 서버 id와 구분돼요(전송할 때는 id를 빼요).
    expect(added.id).toMatch(/^new-/);
  });

  it('종료가 시작보다 이르면 저장할 수 없어요', async () => {
    setup(<TimetableClassEdit classId="new" />);
    fireEvent.change(await screen.findByLabelText('과목명'), { target: { value: '운영체제' } });
    fireEvent.change(screen.getByLabelText('시작'), { target: { value: '15:00' } });
    fireEvent.change(screen.getByLabelText('종료'), { target: { value: '14:00' } });
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeDisabled());
  });
});
