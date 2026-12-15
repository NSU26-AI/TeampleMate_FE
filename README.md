# 팀플메이트 프론트엔드

React 18 + TypeScript + Vite + TanStack Query (기술스택 v0.3 기준). 모바일 웹(PWA), 375 × 812 화면 기준이에요.
원래 피그마 시안(1-1 ~ 7-2)과 기획서 v3, PRD, API 명세 v0.3(openapi)을 따라 만들었어요.

```bash
npm install
npm run dev      # http://localhost:5173  (개발 모드에서는 오른쪽 아래 '화면' 버튼 → 모든 화면 목록)
npm run build    # 타입 검사 + 빌드
```

## 시연 모드와 실제 API
- `VITE_API_BASE_URL`이 없으면 `src/mocks/db.ts`의 시연 데이터로 모든 화면이 움직여요. 시연 날짜는 2026-11-22로 고정돼 있어요.
- `VITE_API_BASE_URL=https://…`를 주면 `src/api/endpoints.ts`의 실제 API(A001~A089, /api/v1)를 불러요.
  인증은 Bearer JWT + 리프레시 쿠키 + `X-CSRF-Token`, POST에는 `Idempotency-Key`, 202 응답은 `/jobs/{id}`를 폴링해요.
- 화면은 `src/data/hooks.ts`의 훅만 쓰기 때문에 어느 쪽인지 몰라요.
- 타입은 `tools/gen_types.py`로 openapi에서 만들었어요 (`src/api/types.ts`).

<<<<<<< HEAD
=======
## 로컬에서 실제 BE에 붙이기
`/api` 요청을 `vite.config.ts` 프록시가 BE(`localhost:8080`)로 넘겨서, 브라우저에서는 FE와 API가 같은 출처(`localhost:5173`)로 보여요. 쿠키·CORS 설정이 따로 필요 없어요.

1. BE 저장소에서 DB와 서버를 띄워요 (`docker compose up -d postgres` → `./gradlew bootRun --args='--spring.profiles.active=local'`).
   BE 환경변수: `FRONTEND_ORIGIN=http://localhost:5173`, `FRONTEND_LOGIN_SUCCESS_URI=http://localhost:5173/#/profile`, `KAKAO_REDIRECT_URI=http://localhost:5173/api/v1/auth/kakao/callback`, `KAKAO_CLIENT_ID` 등.
   카카오 개발자 콘솔의 Redirect URI에도 같은 주소를 등록해야 해요.
2. `cp .env.example .env.local` 후 `npm run dev`.
3. `VITE_API_BASE_URL`을 비우면 다시 시연 데이터로 돌아가요.

>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
## 화면 (라우트는 해시 방식: `#/경로`)
| 번호 | 화면 | 경로 | 파일 |
| --- | --- | --- | --- |
| 1-1 | 카카오 로그인 | `/login` | `Onboarding.tsx` |
| 1-2 | 프로필 설정 (닉네임·알림) | `/profile` | `ProfileSetup.tsx` |
| 2-1 ~ 2-5 | 시간표 업로드·읽는 중·확인·수업 칸 수정·수업 외 일정 | `/timetable/...`, `/schedule/new` | `Onboarding.tsx` |
| 3-1 ~ 3-6 | 홈·방 만들기·초대·입장·방 홈·안내문 업로드 | `/`, `/rooms/...`, `/invite/:code` | `Rooms.tsx` |
| 3-7 | 계획 확인·수정 | `/rooms/:roomId/plan` | `PlanConfirm.tsx` |
| 4-1 ~ 5-5 | 회의 시간 찾기·투표·확정·시작·녹음·정리·회의록 | `/rooms/:roomId/meetings/...` | `Meetings.tsx` |
| 6-1 ~ 6-4 | 할 일 배분안·보드·상세·추가 | `.../assignments`, `/rooms/:roomId/tasks/...` | `Tasks.tsx` |
| 6-5, 6-5b, 6-6 | 에이전트 대화창·판단 기록·1:1 대화 | `/rooms/:roomId/agent`, `.../agent/private` | `Agent.tsx` |
| 7-1, 7-2 | 제출 전 점검·기여 기록 리포트 | `/rooms/:roomId/readiness`, `/rooms/:roomId/reports/:reportId` | `Wrapup.tsx` |

전체 목록은 `src/screens/ScreenIndex.tsx`에 있어요.

## 시안에서 바꾼 점
- **1-2:** '카카오 기본값' 칩이 닉네임 입력칸과 겹쳐서, 이름표와 2~10자 규칙은 위로, 카카오 안내와 글자 수는 아래로 옮겼어요. 2~10자 검사를 넣었어요.
- **3-7:** "중간 마감 날짜가 흐렸어요"를 "중간 마감 날짜를 확실히 읽지 못했어요 … 맞는지 확인해 주세요"로 바꿨어요. 각 줄이 자기 높이를 갖는 목록으로 바꿔 제출물이 중간 마감과 겹치지 않아요. 날짜를 확인해야 계획을 확정할 수 있어요.
- **대조 후 고친 6곳 (2026-12-15):**
  - **3-3:** 초대 링크 QR 코드를 넣었어요(PRD F-04). 외부 패키지 없이 `src/lib/qr.ts`에서 그려요(QR Model 2, 오류 정정 M, 버전 1~10).
  - **3-4:** 확정 시간표가 없으면 "시간표 등록하기"로 안내하고, 등록을 마치면 초대 화면으로 돌아와요. 같은 방에 같은 닉네임이 있으면(409 NICKNAME_TAKEN) 바꿀 칸이 나와요. 입장하면 그 방 홈으로 가요(A029 응답 Room).
  - **4-1:** 회의 찾기 주간을 오늘 기준 월~금으로 계산하고, 지난주·다음 주 버튼이 동작해요. 실제 API에서는 팀원의 바쁨 정보(A030)로 빈 시간 표를 그리고, 후보 검색(A040)에 그 주의 시작·끝을 ISO 시각으로 보내요.
  - **5-5:** 회의록 맨 위에 요약을 보여주고, "발언 기록 전체 보기"에서 발언별 전체 기록(A052)을 시간순으로 볼 수 있어요(PRD F-08).
  - **7-2:** 맡은 일·끝낸 일·넘긴 일마다 "근거"를 누르면 할 일별 변경 기록(A065)을 볼 수 있어요(PRD F-16).
  - **3-7:** 안내문에서 읽은 목표(draft.goal)를 보여주고 고칠 수 있어요.
- 요일은 모두 날짜에서 계산해요. 시안의 12/10 (수), 11/25 (화) 같은 요일은 2026년 달력과 맞지 않아 고쳤어요.

## 디자인 값
`src/styles/global.css` 맨 위 `:root`에 모여 있어요.
- 시안에서 확인한 색: 글자 #24252c, 보조 글자 #6e6a7c, 기본 보라 #5f33e1 / #4720b8 / #eee9ff, 선 #e8e6ef, 바탕 #f5f4f9 · #f7f6fb, 상태색(초록·노랑·분홍·주황 쌍), 포인트 #2aa37a · #f478b8, 카드 모서리 16px.
- 짐작한 값: 아래 큰 버튼과 배경 동그라미의 정확한 색, 입력칸 테두리, 카카오 노랑 #fee500, 흐린 글자 #9a96a8.
- 시안 데이터에서 잘려 있던 긴 문구 몇 개는 뒷부분을 문맥에 맞게 채웠어요.

## 백엔드와 맞춰야 할 것
- `Assignment`에 읽기 신뢰도(확신도) 필드가 없어요. 지금은 실제 API에서 중간 마감이 비어 있으면 "직접 입력"으로 안내해요.
- `Job`에 진행률이 없어서 상태(대기·진행·완료)로 대략 보여줘요.
- 리포트의 `evidenceEventIds`를 하나씩 조회하는 API가 없어서, 7-2 근거 기록은 할 일별 변경 근거(A065)로 보여줘요.
<<<<<<< HEAD
- 할 일 배분안의 업무량(배정/가용 시간), 할 일이 생긴 회의, 판단 기록 일부는 API에 없어 시연 데이터에서만 보여요.

## 실제 백엔드(TeampleMate_BE)와 대조한 결과 (2026-12-15)
프론트가 부르는 주소는 모두 백엔드에 있어요. 아래는 백엔드에 아직 없거나 다르게 동작해서 프론트에서 막아 둔 부분이에요.

**백엔드에 없는 기능** (프론트는 `notInBackend`로 "아직 백엔드에 없는 기능이에요"를 보여 줘요)
- A007 프로필 수정: 바꾼 닉네임·기술은 이 기기 화면에만 반영돼요.
- A016~A019 수업 외 일정: 목록은 빈 것으로 보여요.
- A031~A036 과제 안내문 읽기·계획 만들기: 3-6에서 안내하고 방 홈으로 보내요. 3-7 계획 확인도 열리지 않아요.
- A054~A055 반대 의견 카드, A079~A080 제출 전 점검, A086~A087 푸시 알림.
  7-1은 점검 대신 기여 기록 리포트(A081)를 바로 만드는 화면을 보여 줘요.

**백엔드가 다르게 동작하는 것**
- 팀원·방 응답에 "나"를 알려 주는 값(`userId`, `isMe`, `myMemberId`)이 없어요. 프론트는 방을 만들거나 들어갈 때 쓴 닉네임,
  녹음 동의 응답의 `memberId`로 내 팀원 ID를 찾아요. 백엔드에 `isMe`나 `myMemberId`가 생기면 그걸 쓰는 게 정확해요.
- 투표 응답(`Vote`)에 회의 ID가 없고, 회의 시간 후보를 다시 받는 API가 없어요. 4-1에서 받은 후보와 투표 ID를 이 기기에
  기억해 두고, 다른 기기에서는 열려 있는 회의 시간 투표를 찾아 보여 줘요.
- 회의는 투표 마감 → 시간 채워짐 → 방장이 확정(A042) → `SCHEDULED` 순서예요. 4-3은 이 단계마다 다른 화면을 보여 줘요.
- 대화(A070·A072)는 최신순으로 와서, 화면에서 오래된 순으로 뒤집어요.
- 없는 주소는 404가 아니라 500 `INTERNAL_ERROR`로 와요.
- 로그인: 백엔드 `FRONTEND_LOGIN_SUCCESS_URI`는 프론트 주소의 `#/login`, `FRONTEND_ORIGIN`은 프론트 주소와 정확히 같아야 해요.
  리프레시 쿠키가 다른 사이트로 보내지려면 `SameSite=None; Secure` 설정과 HTTPS가 필요해요.

**자동 갱신**: 실제 서버 모드에서 할 일·회의·투표·리포트는 15초마다, 에이전트 대화는 5초마다 다시 받아요.
=======
- 실제 API의 Profile과 Member를 잇는 필드가 없어서 `myMemberId()`는 닉네임으로 내 멤버를 찾아요(방 안 닉네임은 유일). Member에 `isMe`나 `userId`가 생기면 그 값으로 바꿔요.
- 할 일 배분안의 업무량(배정/가용 시간), 할 일이 생긴 회의, 판단 기록 일부는 API에 없어 시연 데이터에서만 보여요.
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
