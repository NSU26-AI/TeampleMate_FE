// 화면에 보여주는 공통 문구 모음.
// 같은 문구를 여러 곳에서 따로 쓰면 어긋나기 쉬워서 한 곳에서만 정의해요.

/**
 * 백엔드에 없거나 이번 범위(P0) 밖이라 아직 동작하지 않는 기능을 눌렀을 때 보여주는 안내 문구.
 * - 토스트(comingSoon)와 api/client.ts의 notInBackend 오류가 모두 이 값을 써요.
 */
export const COMING_SOON_MESSAGE = '추후 고도화할 예정이에요';

/**
 * 입장 화면(3-4)의 기여 기록 안내 문구. PRD F-04 문구를 그대로 고정해요.
 * 서버 미리보기(A027)가 주는 contributionNotice는 문구가 달라서 화면에 쓰지 않아요.
 * (입장할 때 동의 값 acceptContributionNotice=true를 보내는 것은 그대로예요.)
 */
export const CONTRIBUTION_NOTICE = '프로젝트가 끝나면 맡은 일·완료한 일·회의 참석이 기여 기록으로 정리돼요';

/** 초대 링크(A026)는 방장만 만들 수 있어서(서버가 아니면 403), 방장이 아닌 사람에게 보여주는 안내예요. */
export const INVITE_OWNER_ONLY_MESSAGE = '방장만 초대 링크를 만들 수 있어요. 팀원을 초대하려면 방장에게 링크를 받아 주세요.';
