// 6-4 할 일 직접 추가: 제출 버튼을 막아 둔 상태(lib/features의 MANUAL_TASK_SUBMIT_ENABLED=false, 기본값)의 테스트.
// 막는 이유는 lib/features에 있어요. 입력 화면과 'AI로 다시 제안'은 그대로 쓸 수 있어야 하고,
// 제출만 막혀 담당자가 비어 있는 할 일이 만들어지지 않아야 해요.
import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api/client', async (importOriginal) => ({ ...(await importOriginal<typeof import('../api/client')>()), USE_MOCK: false }));

import { api } from '../api/endpoints';
import type * as T from '../api/types';
import { COMING_SOON_MESSAGE } from '../lib/messages';
import { TaskNew } from '../screens/Tasks';
import { renderScreen } from './render';

beforeEach(() => {
  window.location.hash = '#/start';
  vi.spyOn(api, 'me').mockResolvedValue({ nickname: '민영' } as T.Profile);
  vi.spyOn(api, 'members').mockResolvedValue([{ id: '11', nickname: '민영', status: 'ACTIVE' } as T.Member]);
  vi.spyOn(api, 'assignment').mockRejectedValue(new Error('NOT_IN_BACKEND'));
});

describe('TaskNew 제출 막기', () => {
  it('입력 화면은 열려 있고(AI 제안 버튼 포함) 제출 버튼은 비어 있어도 눌러져요', () => {
    renderScreen(<TaskNew roomId="1" />);
    expect(screen.getByRole('button', { name: 'AI로 다시 제안' })).toBeTruthy();
    expect((screen.getByRole('button', { name: '할 일 추가' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('입력을 다 채워도 제출하면 안내만 뜨고 할 일은 만들어지지 않아요', async () => {
    const add = vi.spyOn(api, 'addTask');
    renderScreen(<TaskNew roomId="1" />);
    fireEvent.change(screen.getByLabelText('제목'), { target: { value: '발표 자료' } });
    fireEvent.change(screen.getByLabelText('마감일'), { target: { value: '2026-12-20' } });
    fireEvent.change(screen.getByLabelText('1단계'), { target: { value: '초안 쓰기' } });
    fireEvent.click(screen.getByRole('button', { name: '할 일 추가' }));
    expect(await screen.findByText(COMING_SOON_MESSAGE)).toBeTruthy();
    expect(add).not.toHaveBeenCalled();
  });
});
