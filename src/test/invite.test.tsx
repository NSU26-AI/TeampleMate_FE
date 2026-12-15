// 3-3(팀원 초대)·3-4(초대 입장) 화면 테스트. 시연 모드(USE_MOCK)의 시연용 데이터로 그려 확인해요.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../mocks/db';
import { CONTRIBUTION_NOTICE, INVITE_OWNER_ONLY_MESSAGE } from '../lib/messages';
import { InviteJoin, RoomInvite } from '../screens/Rooms';
import { renderScreen } from './render';

// 다른 테스트에 영향이 없도록 바꾼 멤버 역할을 되돌려요.
const originalRoles = db.members.r1.map((m) => m.role);
afterEach(() => db.members.r1.forEach((m, i) => (m.role = originalRoles[i])));

describe('3-3 팀원 초대', () => {
  it('방장에게는 초대 링크를 보여준다', async () => {
    renderScreen(<RoomInvite roomId="r1" />);
    expect(await screen.findByText(db.invite.url.replace(/^https?:\/\//, ''))).toBeTruthy();
    expect(screen.queryByText(INVITE_OWNER_ONLY_MESSAGE)).toBeNull();
  });

  it('방장이 아니면 링크 대신 "방장만 만들 수 있어요" 안내를 보여주고 링크를 만들지 않는다', async () => {
    // 시연 데이터의 내 멤버(m1)를 일반 멤버로 바꿔요(서버 A026은 방장만 발급, 아니면 403).
    db.members.r1.forEach((m) => (m.role = m.id === 'm1' ? 'MEMBER' : m.role));
    renderScreen(<RoomInvite roomId="r1" />);
    expect(await screen.findByText(INVITE_OWNER_ONLY_MESSAGE)).toBeTruthy();
    // 링크도 '만드는 중' 문구도 없어야 해요(발급 요청을 하지 않았다는 뜻).
    expect(screen.queryByText(db.invite.url.replace(/^https?:\/\//, ''))).toBeNull();
    expect(screen.queryByText('링크를 만드는 중이에요')).toBeNull();
  });
});

describe('3-4 초대 입장', () => {
  it('서버 문구 대신 PRD F-04 기여 기록 문구를 보여준다', async () => {
    renderScreen(<InviteJoin token="t" />);
    await waitFor(() => expect(screen.getByText(CONTRIBUTION_NOTICE)).toBeTruthy());
    expect(screen.queryByText(db.invitePreview.contributionNotice)).toBeNull();
  });
});
