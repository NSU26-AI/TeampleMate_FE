// vitest 공통 준비 파일(vite.config.ts의 test.setupFiles).
// jest-dom을 불러오면 toBeInTheDocument 같은 DOM 확인용 비교 함수가 expect에 등록돼요.
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// 테스트가 끝날 때마다 그려 둔 화면을 치워서 다음 테스트에 영향이 없게 해요.
afterEach(() => {
  cleanup();
});

// router.tsx의 navigate()가 window.scrollTo를 부르는데 jsdom에는 구현이 없어 경고가 나요. 빈 함수로 대신해요.
window.scrollTo = () => undefined;
// 대화창(6-5)은 새 메시지가 오면 scrollIntoView로 맨 아래로 내려가는데 jsdom에는 구현이 없어요. 빈 함수로 대신해요.
Element.prototype.scrollIntoView = () => undefined;
