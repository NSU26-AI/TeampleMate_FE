import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

<<<<<<< HEAD
export default defineConfig({
  plugins: [react()],
=======
// 로컬 개발에서 FE(5173)와 API(8080)의 출처가 다르면 refresh 쿠키(SameSite)와 CORS가 걸려요.
// /api 요청을 BE로 넘겨 브라우저 입장에서는 같은 출처(localhost:5173)로 만들어요.
// 배포에서는 Nginx가 같은 역할을 해요. BE 주소가 다르면 아래 값을 바꿔요.
const proxyTarget = 'http://localhost:8080';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: proxyTarget, changeOrigin: false },
    },
  },
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
});
