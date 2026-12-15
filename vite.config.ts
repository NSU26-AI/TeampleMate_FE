import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// 로컬 개발에서 FE(5173)와 API(8080)의 출처가 다르면 refresh 쿠키(SameSite)와 CORS가 걸려요.
// /api 요청을 BE로 넘겨 브라우저 입장에서는 같은 출처(localhost:5173)로 만들어요.
// 배포에서는 Nginx가 같은 역할을 해요. BE 주소가 다르면 아래 값을 바꿔요.
const proxyTarget = 'http://localhost:8080';

export default defineConfig({
  plugins: [react()],
  // 테스트(vitest) 설정: 브라우저 대신 jsdom에서 화면을 그려 봐요.
  // globals는 켜지 않고 각 테스트 파일에서 describe/it/expect를 직접 import해요(타입 설정이 단순해져요).
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    css: false,
    // .env.local에 실서버 주소(VITE_API_BASE_URL)가 있어도 테스트는 항상 시연 모드(USE_MOCK)로 돌려요.
    // 비어 있으면 화면이 mocks/db.ts의 시연 데이터로 그려져서 서버 없이도, 개발자 환경과 무관하게 같은 결과가 나와요.
    env: { VITE_API_BASE_URL: '' },
  },
  server: {
    proxy: {
      '/api': { target: proxyTarget, changeOrigin: false },
    },
  },
});
