// 토스트(comingSoon) 단위 테스트: 문구가 뜨고, 2.5초 뒤에 사라지는지 확인해요.
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastHost, comingSoon, resetToast, showToast } from './ui';
import { COMING_SOON_MESSAGE } from '../lib/messages';
import { notInBackend } from '../api/client';

describe('comingSoon 토스트', () => {
  beforeEach(() => {
    // 시간을 가짜로 돌려서 2.5초를 실제로 기다리지 않고 확인해요.
    vi.useFakeTimers();
    resetToast();
  });
  afterEach(() => {
    resetToast();
    vi.useRealTimers();
  });

  it('문구 상수는 "추후 고도화할 예정이에요"예요', () => {
    expect(COMING_SOON_MESSAGE).toBe('추후 고도화할 예정이에요');
  });

  it('호출하면 role="status"로 문구가 보이고, 2.5초 뒤에 사라져요', () => {
    render(<ToastHost />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    act(() => comingSoon());
    expect(screen.getByRole('status')).toHaveTextContent(COMING_SOON_MESSAGE);

    // 2.4초에는 아직 보여요.
    act(() => void vi.advanceTimersByTime(2400));
    expect(screen.getByRole('status')).toBeInTheDocument();

    // 2.5초가 되면 사라져요.
    act(() => void vi.advanceTimersByTime(100));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('다시 누르면 2.5초를 처음부터 다시 세요', () => {
    render(<ToastHost />);
    act(() => comingSoon());
    act(() => void vi.advanceTimersByTime(2000));
    act(() => comingSoon());
    act(() => void vi.advanceTimersByTime(2000)); // 첫 호출 기준으로는 4초가 지났지만
    expect(screen.getByRole('status')).toBeInTheDocument(); // 두 번째 호출 기준으로는 2초라 아직 보여요.
    act(() => void vi.advanceTimersByTime(500));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('showToast로 다른 문구도 보여줄 수 있어요', () => {
    render(<ToastHost />);
    act(() => showToast('다른 안내'));
    expect(screen.getByRole('status')).toHaveTextContent('다른 안내');
  });
});

describe('notInBackend', () => {
  it('오류 문구가 공통 안내 문구예요(옛 문구가 화면에 새지 않아요)', async () => {
    await expect(notInBackend('수업 외 일정(A016)')).rejects.toMatchObject({ code: 'NOT_IN_BACKEND', message: COMING_SOON_MESSAGE });
  });
});
