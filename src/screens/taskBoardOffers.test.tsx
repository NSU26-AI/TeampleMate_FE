// 할 일 보드: 담당 제안(재배분 투표의 "담당 변경", 직접 지정 등)을 받은 사람이 수락·거절할 수 있어야 한다.
// 막으려는 문제: 제안은 서버에만 쌓이고 대화에도 안 나와서, 회의록 배분안 화면이 아니면 받은 사람이 답할 곳이 없었다.
// 그러면 담당자가 영영 "없음"이거나 "담당 변경" 투표를 해도 새 담당 제안을 볼 수 없다.
import { afterEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { db } from '../mocks/db';
import { TaskAssignments, TaskBoard } from './Tasks';
import { renderScreen } from '../test/render';

// 시연(mock) 데이터를 이 테스트에서만 바꾸므로 끝나면 원래대로 돌려 다른 테스트에 영향이 없게 한다.
const original = db.offers.t3[0].memberId;
afterEach(() => {
  db.offers.t3[0].memberId = original;
});

describe('할 일 보드의 담당 제안 카드', () => {
  it('나에게 온 제안은 수락·거절 버튼과 함께 보여요', async () => {
    db.offers.t3[0].memberId = 'm1'; // m1 = 나(ME_MEMBER_ID)
    renderScreen(<TaskBoard roomId="r1" />);
    expect(await screen.findByRole('button', { name: '수락' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '거절' })).toBeInTheDocument();
  });

  it('남에게 온 제안은 버튼 없이 기다리는 중이라고만 알려요', async () => {
    renderScreen(<TaskBoard roomId="r1" />);
    expect((await screen.findAllByText(/님의 답을 기다리고 있어요/)).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: '수락' })).toBeNull();
  });

  it('이미 수락한 제안은 보드에 카드로 다시 나오지 않아요', async () => {
    renderScreen(<TaskBoard roomId="r1" />);
    await screen.findAllByText(/님의 답을 기다리고 있어요/);
    expect(screen.queryByText('수락함')).toBeNull();
  });
});

// 회의록 배분안 화면(6-1)은 한 할 일에 예전 "수락함" 제안과 새 제안이 함께 있어도 새 제안을 먼저 보여 줘야 한다.
// 막으려는 문제: 목록의 첫 수락/대기 제안을 고르던 때 새 담당 제안이 예전 "수락함"에 가려져 안 보였다.
describe('회의록 배분안 화면의 제안 카드 선택', () => {
  it('수락한 예전 제안과 새 제안이 함께 있으면 새 제안을 보여 줘요', async () => {
    const before = [...db.offers.t3];
    db.offers.t3 = [
      { id: 'o-old', taskId: 't3', memberId: 'm2', status: 'ACCEPTED', reason: '예전 제안', score: 0.5, scoreRuleVersion: 'v1' },
      { id: 'o-new', taskId: 't3', memberId: 'm1', status: 'PROPOSED', reason: '재배분 투표 결과에 따라 제안합니다.', score: 0.7, scoreRuleVersion: 'v1' },
    ];
    try {
      renderScreen(<TaskAssignments roomId="r1" meetingId="m1" />);
      expect(await screen.findByText('재배분 투표 결과에 따라 제안합니다.')).toBeInTheDocument();
      expect(screen.queryByText('예전 제안')).toBeNull();
    } finally {
      db.offers.t3 = before;
    }
  });
});
