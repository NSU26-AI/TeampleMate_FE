// 4-2 투표 화면, 4-3 확정 화면 테스트(시연 모드, 시연용 데이터 사용).
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../mocks/db';
import { MeetingConfirmed } from './Meetings';
import { renderScreen } from '../test/render';

// 시연 데이터를 테스트가 바꾸므로 끝나면 되돌려요.
let roleBackup: string;
beforeEach(() => {
  roleBackup = db.members.r1[0].role;
});
afterEach(() => {
  db.members.r1[0].role = roleBackup as never;
});

describe('4-3 회의 확정', () => {
  it('에이전트 대화창에 공유했다는 문구를 보여주지 않아요(서버는 대화창 메시지를 만들지 않아요)', async () => {
    renderScreen(<MeetingConfirmed roomId="r1" meetingId="m1" />);
    await screen.findByText('회의가 확정됐어요');
    expect(screen.queryByText(/대화창/)).not.toBeInTheDocument();
  });

  it('방장에게는 "+ 안건 추가"가 보여요', async () => {
    renderScreen(<MeetingConfirmed roomId="r1" meetingId="m1" />);
    expect(await screen.findByRole('button', { name: '+ 안건 추가' })).toBeInTheDocument();
  });

  it('방장이 아니면 "+ 안건 추가"가 없어요(A044는 방장만 가능, 아니면 403)', async () => {
    db.members.r1[0].role = 'MEMBER';
    renderScreen(<MeetingConfirmed roomId="r1" meetingId="m1" />);
    await screen.findByText('회의가 확정됐어요');
    await waitFor(() => expect(screen.getByText('배포 서버 결정 (AWS vs 학교 서버)')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: '+ 안건 추가' })).not.toBeInTheDocument();
  });
});
