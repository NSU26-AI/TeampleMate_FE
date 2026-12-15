// 기획서 v3 1-2: 첫 로그인 때 카카오 닉네임을 기본값으로 채우고 2~10자로 바꿀 수 있다.
// ERD v0.3 users.nickname VARCHAR(10), API A007(PATCH /api/v1/users/me).
export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 10;

/** 이모지·결합 문자도 한 글자로 세요. */
type Segmenter = { segment(input: string): Iterable<unknown> };
type SegmenterCtor = new (locale: string, opts: { granularity: 'grapheme' }) => Segmenter;

export function countChars(value: string): number {
  const Seg = (Intl as unknown as { Segmenter?: SegmenterCtor }).Segmenter;
  if (Seg) return Array.from(new Seg('ko', { granularity: 'grapheme' }).segment(value)).length;
  return Array.from(value).length;
}

export type NicknameCheck =
  | { ok: true }
  | { ok: false; reason: 'empty' | 'short' | 'long' | 'space' };

export function checkNickname(raw: string): NicknameCheck {
  const value = raw.trim();
  if (value.length === 0) return { ok: false, reason: 'empty' };
  if (/\s{2,}/.test(value)) return { ok: false, reason: 'space' };
  const n = countChars(value);
  if (n < NICKNAME_MIN) return { ok: false, reason: 'short' };
  if (n > NICKNAME_MAX) return { ok: false, reason: 'long' };
  return { ok: true };
}

export const NICKNAME_ERROR: Record<Exclude<NicknameCheck, { ok: true }>['reason'], string> = {
  empty: '닉네임을 입력해 주세요.',
  short: `${NICKNAME_MIN}자 이상으로 입력해 주세요.`,
  long: `${NICKNAME_MAX}자까지 쓸 수 있어요.`,
  space: '띄어쓰기는 한 칸만 쓸 수 있어요.',
};
