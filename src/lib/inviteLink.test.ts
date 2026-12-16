import { describe, expect, it } from 'vitest';
import { inviteHashFromLocation } from './inviteLink';

// 백엔드가 만드는 초대 링크의 토큰은 43자예요(영문·숫자·_·-).
const TOKEN = 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U_-';

describe('inviteHashFromLocation — 백엔드가 만든 초대 링크를 해시 주소로 바꿔요', () => {
  it('/invites/{토큰}(백엔드가 만드는 형태)을 #/invite/{토큰}으로 바꾼다', () => {
    expect(inviteHashFromLocation(`/invites/${TOKEN}`, '')).toBe(`#/invite/${TOKEN}`);
  });

  it('nginx가 한 번 넘겨 준 /invite/{토큰}도 같은 해시로 바꾼다', () => {
    expect(inviteHashFromLocation(`/invite/${TOKEN}`, '')).toBe(`#/invite/${TOKEN}`);
  });

  it('끝에 슬래시가 붙어도 바꾼다', () => {
    expect(inviteHashFromLocation(`/invites/${TOKEN}/`, '')).toBe(`#/invite/${TOKEN}`);
  });

  it('이미 해시 주소가 있으면 건드리지 않는다(앱 안 이동을 덮어쓰지 않아요)', () => {
    expect(inviteHashFromLocation(`/invites/${TOKEN}`, '#/rooms/1')).toBeNull();
  });

  it('초대 주소가 아니면 건드리지 않는다', () => {
    expect(inviteHashFromLocation('/', '')).toBeNull();
    expect(inviteHashFromLocation('/login/complete', '')).toBeNull();
    expect(inviteHashFromLocation('/invites/', '')).toBeNull();
  });

  it('토큰 모양이 아니면 건드리지 않는다(주소에 아무 글자나 넣어 이동시키지 못해요)', () => {
    expect(inviteHashFromLocation('/invites/short', '')).toBeNull();
    expect(inviteHashFromLocation(`/invites/${TOKEN}/extra`, '')).toBeNull();
    expect(inviteHashFromLocation(`/invites/${TOKEN.slice(1)}?`, '')).toBeNull();
  });
});
