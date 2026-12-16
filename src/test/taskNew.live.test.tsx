// 6-4 할 일 직접 추가: 실서버(live) 모드에서의 기본값·안내 문구·필수 입력 검증 테스트.
// 시연 데이터용 기본값(제목 '발표 슬라이드 초안', 마감 2026-12-12, 평가 항목 'rb2')이 실서버로 새어 나가면
// BE가 400을 돌려주거나(rubricItemIds는 숫자 ID만 허용) 이미 지난 마감으로 할 일이 만들어져요.
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// USE_MOCK을 false로 바꿔 실서버 모드로 화면을 그려요. 나머지 export(ApiError 등)는 원래 것을 써요.
vi.mock('../api/client', async (importOriginal) => ({ ...(await importOriginal<typeof import('../api/client')>()), USE_MOCK: false }));

// 제출 버튼은 기본(lib/features)으로는 꺼져 있어요. 이 파일은 켜진 때의 동작을 확인하고, 꺼진 때는 taskNew.blocked.test.tsx가 확인해요.
vi.mock('../lib/features', () => ({ MANUAL_TASK_SUBMIT_ENABLED: true }));

import { api } from '../api/endpoints';
import type * as T from '../api/types';
import { TaskNew } from '../screens/Tasks';
import { renderScreen } from './render';

const members: T.Member[] = [{ id: '11', nickname: '민영', status: 'ACTIVE' } as T.Member];

beforeEach(() => {
  window.location.hash = '#/start';
  vi.spyOn(api, 'me').mockResolvedValue({ nickname: '민영' } as T.Profile);
  vi.spyOn(api, 'members').mockResolvedValue(members);
  // 평가 항목 목록(A032)은 BE에 없어서 실서버에서는 항상 실패해요.
  vi.spyOn(api, 'assignment').mockRejectedValue(new Error('NOT_IN_BACKEND'));
});

describe('TaskNew (live 모드)', () => {
  it('시연용 기본값 없이 빈 입력으로 시작하고, 필수 항목이 비면 추가 버튼이 막혀요', () => {
    renderScreen(<TaskNew roomId="1" />);
    expect((screen.getByLabelText('제목') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('마감일') as HTMLInputElement).value).toBe('');
    // 단계는 비어 있는 입력칸 하나만(내용이 없으면 유효하지 않아요)
    expect((screen.getByLabelText('1단계') as HTMLInputElement).value).toBe('');
    expect((screen.getByRole('button', { name: '할 일 추가' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/제목.*마감일.*세부 단계/)).toBeTruthy();
  });

  it('담당자 안내 문구를 사실대로(미배정) 보여줘요', () => {
    renderScreen(<TaskNew roomId="1" />);
    expect(screen.queryByText(/에이전트가 이유와 함께 제안해요/)).toBeNull();
    expect(screen.getByText(/담당자 없이 만들면 미배정으로 남아요/)).toBeTruthy();
  });

  it('입력을 채워 보내면 rb2 같은 시연용 평가 항목 없이 숫자 ID만 보내고, 담당자는 생략해요', async () => {
    const add = vi.spyOn(api, 'addTask').mockResolvedValue({ id: '9', version: 1, steps: [], rubricItemIds: [] } as unknown as T.Task);
    renderScreen(<TaskNew roomId="1" />);
    fireEvent.change(screen.getByLabelText('제목'), { target: { value: '발표 자료' } });
    fireEvent.change(screen.getByLabelText('마감일'), { target: { value: '2026-12-20' } });
    fireEvent.change(screen.getByLabelText('1단계'), { target: { value: '초안 쓰기' } });
    fireEvent.click(screen.getByRole('button', { name: '할 일 추가' }));
    await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
    const body = add.mock.calls[0][1];
    expect(body.title).toBe('발표 자료');
    expect(body.stepTexts).toEqual(['초안 쓰기']);
    expect(body.rubricItemIds ?? []).toEqual([]);
    expect(body.proposeToMemberId).toBeUndefined();
    // BE가 알지 못하는 필드를 보내면 400이라 허용된 필드만 있어야 해요.
    const allowed = ['title', 'dueAt', 'requiredSkills', 'estimatedMinutes', 'stepTexts', 'rubricItemIds', 'proposeToMemberId', 'description', 'milestoneId'];
    expect(Object.keys(body).filter((k) => !allowed.includes(k))).toEqual([]);
  });
});
