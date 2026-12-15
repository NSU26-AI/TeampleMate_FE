<<<<<<< HEAD
import { ApiError } from './api/client';
=======
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from './App';
import './styles/global.css';

<<<<<<< HEAD
// 4xx(권한·없음·검증)와 백엔드에 없는 기능은 다시 시도해도 같아서 바로 보여 줘요.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (count, e) => !(e instanceof ApiError && (e.status < 500 || e.code === 'NOT_IN_BACKEND')) && count < 2,
    },
  },
});
=======
// BE(A026)가 만드는 초대 링크는 `https://도메인/invites/<토큰>` 형태인데, 이 앱의 라우트는 해시 방식(`#/invite/<토큰>`)이에요.
// 링크로 처음 들어오면 해시 주소로 바꿔 줘서 입장 화면(3-4)이 열리게 해요. 라우터가 뜨기 전에 한 번만 실행해요.
const inviteLink = window.location.pathname.match(/^\/invites?\/([^/]+)\/?$/);
if (inviteLink) window.history.replaceState(null, '', `/#/invite/${inviteLink[1]}`);

const queryClient = new QueryClient();
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
