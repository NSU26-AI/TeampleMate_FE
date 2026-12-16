// 백엔드가 만들어 주는 초대 링크를 이 앱의 해시 라우터 주소로 바꿔 주는 도우미예요.
//
// 왜 필요한가:
//  - 이 앱의 라우터는 `#/경로`(해시) 방식이라 주소의 경로(pathname)는 읽지 않아요(router.tsx).
//  - 그런데 백엔드(InviteLinks.urlPrefix)가 만드는 초대 링크는 `https://도메인/invites/{토큰}`처럼 `#`이 없어요.
//  - 그래서 링크로 들어오면 초대 화면(3-4)이 아니라 홈이 떠요. 초대 토큰도 저장되지 않아서
//    로그인과 시간표 등록을 마쳐도 방에 참여하지 못했어요.
//
// 서버(Nginx)는 `/invites/{토큰}`을 `/invite/{토큰}`으로 한 번 넘겨 주지만 역시 `#`은 없어서, 둘 다 여기서 받아요.

/** 백엔드가 발급하는 초대 토큰의 모양: 영문·숫자·`_`·`-` 43자(TokenSecrets.valid와 같아요). */
const INVITE_PATH = /^\/invites?\/([A-Za-z0-9_-]{43})\/?$/;

/**
 * 현재 주소가 초대 링크이면 바꿔 줄 해시(`#/invite/{토큰}`)를, 아니면 null을 돌려줘요.
 * - 이미 해시 주소가 있으면 null: 앱 안에서 이동한 주소를 덮어쓰지 않아요.
 * - 토큰 모양이 아니면 null: 주소에 아무 글자나 넣어서 화면을 바꾸지 못하게 해요.
 */
export function inviteHashFromLocation(pathname: string, hash: string): string | null {
  if (hash.startsWith('#/')) return null;
  const match = INVITE_PATH.exec(pathname);
  return match ? `#/invite/${match[1]}` : null;
}

/**
 * 앱을 그리기 전에 한 번 불러요. 초대 링크로 들어왔으면 주소창을 `/#/invite/{토큰}`으로 바꿔요.
 * replaceState라서 방문 기록이 늘지 않고(뒤로 가기가 깨지지 않아요), 라우터는 처음 그릴 때 해시를 읽어요.
 */
export function normalizeInviteLink(location: Location = window.location, history: History = window.history) {
  const hash = inviteHashFromLocation(location.pathname, location.hash);
  if (hash) history.replaceState(null, '', `/${hash}`);
}
