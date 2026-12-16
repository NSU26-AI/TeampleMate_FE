import { ApiError } from './api/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from './App';
import './styles/global.css';
import { normalizeInviteLink } from './lib/inviteLink';

// 백엔드가 만든 초대 링크(/invites/{토큰})는 `#`이 없어서 그대로는 홈이 떠요. 앱을 그리기 전에 해시 주소로 바꿔요.
normalizeInviteLink();

// 날짜·시간 입력칸을 투명하게 카드 전체에 덮어 둔 화면(*__native)에서는, 데스크톱 Chrome이 칸을 눌러도
// 선택 창을 안 열고 보이지 않는 숫자 칸에 커서만 둬요(그래서 값이 안 바뀌는 것처럼 보여요).
// 눌렀을 때 선택 창을 직접 열어 줘요. 휴대폰 브라우저는 원래 열리므로 영향이 없어요.
document.addEventListener('click', (e) => {
  const t = e.target;
  if (t instanceof HTMLInputElement && /native/.test(t.className) && (t.type === 'date' || t.type === 'time')) {
    try {
      t.showPicker();
    } catch {
      /* 이미 열려 있거나 지원하지 않으면 기본 동작에 맡겨요 */
    }
  }
});

// 4xx(권한·없음·검증)와 백엔드에 없는 기능은 다시 시도해도 같아서 바로 보여 줘요.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, e) => !(e instanceof ApiError && (e.status < 500 || e.code === 'NOT_IN_BACKEND')) && count < 2,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
