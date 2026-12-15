// 화면에 보여주는 공통 문구 모음.
// 같은 문구를 여러 곳에서 따로 쓰면 어긋나기 쉬워서 한 곳에서만 정의해요.

/**
 * 백엔드에 없거나 이번 범위(P0) 밖이라 아직 동작하지 않는 기능을 눌렀을 때 보여주는 안내 문구.
 * - 토스트(comingSoon)와 api/client.ts의 notInBackend 오류가 모두 이 값을 써요.
 */
export const COMING_SOON_MESSAGE = '추후 고도화할 예정이에요';
