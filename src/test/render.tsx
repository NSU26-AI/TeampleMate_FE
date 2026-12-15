// 화면 테스트용 렌더 도우미.
// 화면들은 react-query 훅(src/data/hooks.ts)을 쓰므로 QueryClientProvider가 꼭 필요하고,
// 비P0 안내(comingSoon)가 뜨는 ToastHost도 같이 그려야 문구를 확인할 수 있어요.
// VITE_API_BASE_URL이 없는 테스트 환경에서는 USE_MOCK이 true라서 화면이 시연용 데이터(mocks/db.ts)로 그려져요.
import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastHost, resetToast } from '../components/ui';

export function renderScreen(ui: ReactElement) {
  // 테스트마다 새 캐시를 쓰고, 실패해도 다시 시도하지 않게 해서(retry: false) 테스트가 빨리 끝나게 해요.
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  resetToast();
  return render(
    <QueryClientProvider client={client}>
      {ui}
      <ToastHost />
    </QueryClientProvider>,
  );
}
