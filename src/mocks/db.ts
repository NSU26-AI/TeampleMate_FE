// 시연용 예시 데이터. 피그마 시안의 글과 숫자를 그대로 옮겼어요 (AI 경진대회 팀, 민영·지훈·서연).
// VITE_API_BASE_URL을 넣으면 이 데이터 대신 실제 서버를 불러요.
import type * as T from '../api/types';

export const ME_MEMBER_ID = 'm1';

export const db = {
  profile: { id: 'u1', nickname: '민영🍀', skills: ['Spring Boot', 'Java', 'MySQL', 'Python'], notificationEnabled: true } as T.Profile,
  /** 첫 로그인 여부 (1-2를 보여줄지) */
  firstLogin: true,
  kakaoNickname: '민영🍀',

  // 시연용 사용자는 시간표를 이미 확정한 상태예요(3-4 초대 화면이 시안처럼 보이도록). 2-5에서 다시 확정해도 돼요.
  timetable: {
    id: 't1',
    state: 'CONFIRMED',
    version: 1,
    events: [
      ev('c1', '자료구조', '공학관 301', 1, '09:00', '10:30'),
      ev('c2', '확률과 통계', '인문관 204', 1, '13:00', '14:30'),
      ev('c3', '객체지향', '공학관 412', 2, '10:30', '12:00'),
      ev('c4', '시스템 프로그래밍', '공학관 305', 2, '15:00', '16:30'),
      ev('c5', '자료구조', '공학관 301', 3, '09:00', '10:30'),
      ev('c6', '확률과 통계', '인문관 204', 3, '13:00', '14:30'),
      ev('c7', '객체지향', '공학관 412', 4, '10:30', '12:00'),
      ev('c8', '시스템 프로그래밍', '공학관 305', 4, '15:00', '16:30'),
      ev('c9', '생성형AI 활용', '공학관 210', 5, '10:30', '13:30'),
    ],
  } as T.Timetable,
  /** AI가 흐리게 읽은 수업 칸과 확신도 (API v0.3에는 없는 값, 2-3·2-4 표시용) */
  timetableLowConfidence: { c9: { confidence: 54, readTitle: '생성형AI활용프로그래밍' } } as Record<string, { confidence: number; readTitle: string }>,
  scheduleEvents: [
    { id: 's1', kind: 'WORK', title: '알바', recurrence: 'WEEKLY', dayOfWeek: 3, startTime: '18:00', endTime: '22:00', timezone: 'Asia/Seoul' },
    { id: 's2', kind: 'EXAM', title: '자료구조 기말고사', recurrence: 'ONCE', startsAt: '2026-12-02T10:30:00+09:00', endsAt: '2026-12-02T12:00:00+09:00', timezone: 'Asia/Seoul' },
  ] as T.ScheduleEvent[],

  rooms: [
    room('r1', 'AI 경진대회 팀', '2026-12-17T23:59:00+09:00', 62, 'MEETING_SCHEDULED'),
    room('r2', '객체지향 조별과제', '2026-12-04T23:59:00+09:00', 40, 'IN_PROGRESS'),
    room('r3', '확률과 통계 발표', '2026-11-28T23:59:00+09:00', 87, 'IN_PROGRESS'),
  ] as T.Room[],
  roomMeta: {
    r1: { memberCount: 3, taskCount: 8, courseName: 'AI Agent 경진대회', goal: 'AI Agent 경진대회 출품', startedOn: '2026-11-22' },
    r2: { memberCount: 4, taskCount: 5, courseName: '객체지향프로그래밍', goal: '조별과제', startedOn: '2026-11-10' },
    r3: { memberCount: 2, taskCount: 3, courseName: '확률과 통계', goal: '발표', startedOn: '2026-11-15' },
  } as Record<string, { memberCount: number; taskCount: number; courseName: string; goal: string; startedOn: string }>,

  members: {
    r1: [
      { id: 'm1', nickname: '민영', role: 'OWNER', status: 'ACTIVE', skills: ['Spring Boot', 'MySQL'] },
      { id: 'm2', nickname: '지훈', role: 'MEMBER', status: 'ACTIVE', skills: ['Python', 'LLM'] },
      { id: 'm3', nickname: '서연', role: 'MEMBER', status: 'ACTIVE', skills: ['Figma', 'React'] },
    ],
  } as Record<string, T.Member[]>,
  memberFullName: { m1: '안민영', m2: '김지훈', m3: '이서연' } as Record<string, string>,
  scheduleShared: { m1: true, m2: true, m3: false } as Record<string, boolean>,

  invite: { id: 'i1', url: 'https://teamplmate.app/r/7KX2-QM', expiresAt: '2026-11-29T23:59:00+09:00' } as T.Invite,
  invitePreview: {
    roomName: 'AI 경진대회 팀',
    deadlineAt: '2026-12-17T23:59:00+09:00',
    contributionNotice: '프로젝트가 끝나면 맡은 일·완료·참석 기록으로 기여 기록 리포트를 만들어요. 점수나 순위는 매기지 않아요.',
  } as T.InvitePreview,

  assignment: {
    id: 'a1',
    state: 'DRAFT',
    version: 1,
    draft: {
      title: 'AI Agent 경진대회 출품',
      goal: '팀 프로젝트 매니저 AI 에이전트를 만들어 출품',
      deadlineAt: '2026-12-17T23:59:00+09:00',
      intermediateDeadlines: [{ title: '중간발표', dueAt: '2026-12-10T23:59:00+09:00' }],
      deliverables: [{ id: 'd1', title: '보고서' }, { id: 'd2', title: '발표 자료' }, { id: 'd3', title: '코드' }],
      rubricItems: [
        { id: 'rb1', title: '문제 정의', points: 20 },
        { id: 'rb2', title: '발표 구성', points: 20 },
        { id: 'rb3', title: '구현 완성도', points: 40 },
        { id: 'rb4', title: '팀 협업', points: 20 },
      ],
    },
    confirmed: null,
  } as T.Assignment,
  /** AI가 확실히 읽지 못한 과제 항목 (API v0.3에는 없는 값. 3-7 안내 표시용) */
  assignmentUncertain: ['intermediateDeadlines.0'] as string[],
  plan: {
    assignmentId: 'a1',
    version: 1,
    state: 'DRAFT',
    milestones: [
      ms('p1', '주제 확정', '2026-12-04', '2026-12-06', 1),
      ms('p2', '자료 조사', '2026-12-06', '2026-12-08', 2),
      ms('p3', '중간발표', '2026-12-08', '2026-12-10', 3, true),
      ms('p4', '구현', '2026-12-10', '2026-12-14', 4),
      ms('p5', '최종 제출', '2026-12-14', '2026-12-17', 5, true),
    ],
    tasks: [
      ...pt('p1', 2, '2026-12-06'),
      ...pt('p2', 3, '2026-12-08'),
      ...pt('p3', 3, '2026-12-10'),
      ...pt('p4', 4, '2026-12-14'),
      ...pt('p5', 2, '2026-12-17'),
    ],
  } as T.Plan,

  meetings: {
    r1: [
      {
        id: 'm1',
        roomId: 'r1',
        status: 'CONFIRMED',
        startsAt: '2026-11-25T15:00:00+09:00',
        endsAt: '2026-11-25T16:00:00+09:00',
        location: '3공학관 2층 라운지',
        version: 1,
        agendaItems: [
          { id: 'ag1', text: '배포 서버 결정 (AWS vs 학교 서버)', sourceKind: 'DEFERRED_DECISION' },
          { id: 'ag2', text: '로그인 인증 방식 정하기', sourceKind: 'BLOCKED_TASK' },
          { id: 'ag3', text: '12/7 참가신청서 내용 확정', sourceKind: 'MILESTONE' },
        ],
      },
    ],
  } as Record<string, T.Meeting[]>,
  /** 안건 출처 설명 (4-3 표시용) */
  agendaSourceLabel: { DEFERRED_DECISION: '지난 회의 보류 안건', BLOCKED_TASK: '막힌 작업 · 민영', MILESTONE: '다가오는 마일스톤', MANUAL: '직접 추가' } as Record<string, string>,
  candidates: [
    { id: 'cd1', startsAt: '2026-11-25T15:00:00+09:00', endsAt: '2026-11-25T16:00:00+09:00', relaxation: 'LATE_JOIN', lateMemberId: 'm3', lateJoinAt: '2026-11-25T15:30:00+09:00', expiresAt: '2026-11-23T18:00:00+09:00' },
    { id: 'cd2', startsAt: '2026-11-27T16:30:00+09:00', endsAt: '2026-11-27T17:10:00+09:00', relaxation: 'SHORTEN', lateMemberId: null, lateJoinAt: null, expiresAt: '2026-11-23T18:00:00+09:00' },
    { id: 'cd3', startsAt: '2026-11-28T17:30:00+09:00', endsAt: '2026-11-28T18:30:00+09:00', relaxation: 'LATE_JOIN', lateMemberId: 'm1', lateJoinAt: '2026-11-28T18:00:00+09:00', expiresAt: '2026-11-23T18:00:00+09:00' },
  ] as T.Candidate[],
  /** 4-1 주간 겹침 표 (요일×시간 → 비는 사람 수). busy-slots로 계산하는 값 */
  freeGrid: {
    hours: [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    // 월~금 순서
    counts: [
      [1, 2, 1, 2, 1],
      [1, 1, 0, 1, 1],
      [2, 2, 1, 1, 0],
      [3, 2, 3, 2, 1],
      [1, 0, 1, 1, 0],
      [1, 2, 1, 2, 2],
      [2, 1, 2, 1, 3],
      [1, 1, 2, 3, 0],
      [2, 2, 2, 3, 1],
      [3, 3, 1, 3, 2],
      [2, 3, 1, 3, 2],
      [2, 2, 1, 3, 1],
    ],
  },
  meetingVote: {
    id: 'v0',
    roomId: 'r1',
    kind: 'MEETING_TIME',
    title: '회의 시간 투표',
    status: 'OPEN',
    closesAt: '2026-11-23T18:00:00+09:00',
    options: [
      { id: 'cd1', label: '수 11/25 · 15:00 – 16:00', action: 'MEETING_TIME', count: 2 },
      { id: 'cd2', label: '금 11/27 · 16:30 – 17:10', action: 'MEETING_TIME', count: 1 },
      { id: 'cd3', label: '토 11/28 · 17:30 – 18:30', action: 'MEETING_TIME', count: 0 },
    ],
    myOptionId: null,
    winningOptionId: null,
    needsOwnerResolution: false,
  } as T.Vote,
  meetingVoters: { cd1: ['m1', 'm2'], cd2: ['m2'], cd3: [] } as Record<string, string[]>,
  participants: [
    { memberId: 'm1', recordingConsented: true, arrivedAt: '2026-11-25T14:58:00+09:00', attendanceStatus: 'ON_TIME' },
    { memberId: 'm2', recordingConsented: true, arrivedAt: '2026-11-25T14:56:00+09:00', attendanceStatus: 'ON_TIME' },
    { memberId: 'm3', recordingConsented: false, arrivedAt: null, attendanceStatus: 'PENDING' },
  ] as T.Participant[],

  minutes: {
    id: 'mn1',
    version: 1,
    state: 'DRAFT',
    summary: '배포는 AWS로 바꾸고, 로그인 방식은 다음 회의로 넘겼어요.',
    decisions: [
      { id: 'de1', text: 'DB는 MySQL 사용', status: 'DECIDED', sourceUtteranceIds: [], conflictsWithId: null },
      { id: 'de2', text: '배포는 AWS로 진행', status: 'DECIDED', sourceUtteranceIds: [], conflictsWithId: 'old1' },
      { id: 'de3', text: '메인 화면 디자인은 서연 담당', status: 'DECIDED', sourceUtteranceIds: [], conflictsWithId: null },
      { id: 'de4', text: '로그인 인증 방식 (세션 vs JWT)', status: 'DEFERRED', sourceUtteranceIds: [], conflictsWithId: null },
    ],
    speakers: [
      { id: 'sp1', speakerKey: '화자 1', memberId: 'm2', mappingSource: 'AI_GUESS' },
      { id: 'sp2', speakerKey: '화자 2', memberId: 'm3', mappingSource: 'AI_GUESS' },
      { id: 'sp3', speakerKey: '화자 3', memberId: null, mappingSource: 'UNMAPPED' },
    ],
    taskCandidates: [
      cand('k1', 'API 명세서 작성', 'm1', '2026-11-27T23:59:00+09:00', 240, ['Spring Boot']),
      cand('k2', '메인 화면 디자인', 'm3', '2026-11-29T23:59:00+09:00', 240, ['Figma']),
      cand('k3', 'STT API 비교 테스트', null, '2026-11-28T23:59:00+09:00', 120, ['Python']),
      cand('k4', '시간표 읽기 정확도 측정', null, '2026-12-04T23:59:00+09:00', 120, ['Python']),
    ],
  } as T.Minutes,
  conflictNote: { old1: '11/18 결정 “학교 서버”를 바꿨어요' } as Record<string, string>,
  devilCards: [
    { id: 'dv1', decisionId: 'de2', question: '학교 서버를 쓰기로 했던 이유(비용 0원)는 이제 괜찮은가요? AWS 비용은 누가 확인하나요?', status: 'OPEN' },
  ] as T.DevilCard[],

  tasks: {
    r1: [
      task('t1', 'API 명세서 작성', 'm1', '2026-11-27T23:59:00+09:00', 'IN_PROGRESS', true, 240, ['API 목록 정리', '요청·응답 형식 작성', '에러 코드 정리', '팀원 검토 받기'], 1, ['rb2']),
      task('t2', '메인 화면 디자인', 'm3', '2026-11-29T23:59:00+09:00', 'IN_PROGRESS', false, 240, ['와이어프레임', '컬러 정하기', '홈 화면', '방 홈', '할 일 화면'], 3, ['rb3']),
      task('t3', 'STT API 비교 테스트', null, '2026-11-28T23:59:00+09:00', 'TODO', false, 120, ['후보 3개 고르기', '같은 녹음으로 돌리기', '정확도 표 만들기'], 0, ['rb3']),
      task('t4', '참가신청서 초안', 'm1', '2026-11-24T23:59:00+09:00', 'DONE', false, 120, ['개요', '팀 소개', '기능 설명', '제출'], 4, ['rb1']),
      task('t5', '시간표 읽기 정확도 측정', 'm2', '2026-12-04T23:59:00+09:00', 'TODO', false, 120, ['정답 시간표 10장', '인식 돌리기'], 0, ['rb3']),
      task('t6', '문제 정의 문서', 'm2', '2026-11-23T23:59:00+09:00', 'DONE', false, 120, ['초안', '검토'], 2, ['rb1']),
      task('t7', '로그인 화면', 'm3', '2026-11-26T23:59:00+09:00', 'DONE', false, 120, ['화면', '연동'], 2, ['rb3']),
      task('t8', '배포 서버 준비', 'm2', '2026-11-24T23:59:00+09:00', 'DONE', false, 120, ['계정', '설정'], 2, ['rb3']),
    ],
  } as Record<string, T.Task[]>,
  taskOrigin: { t1: '11/25 회의', t2: '11/25 회의', t3: '과제 계획', t4: '11/18 회의', t5: '11/25 회의' } as Record<string, string>,
  /** 할 일 단계 중 AI가 제안한 단계 (6-3 표시용) */
  aiSuggestedSteps: new Set(['t1-s1', 't1-s2', 't1-s3']),
  offers: {
    t1: [{ id: 'o1', taskId: 't1', memberId: 'm1', status: 'ACCEPTED', reason: '회의에서 직접 맡겠다고 했어요. 프론트 연동이 기다리고 있어 마감을 앞당겼어요.', score: 0.92, scoreRuleVersion: 'v1' }],
    t3: [{ id: 'o3', taskId: 't3', memberId: 'm2', status: 'PROPOSED', reason: 'Python·LLM을 할 줄 알고, 이번 주 남은 시간이 가장 많아요 (5시간).', score: 0.81, scoreRuleVersion: 'v1' }],
    t5: [{ id: 'o5', taskId: 't5', memberId: 'm2', status: 'PROPOSED', reason: '서연님은 12/2 시험이 있어 이번 주는 빼고 배정했어요.', score: 0.74, scoreRuleVersion: 'v1' }],
  } as Record<string, T.AssignmentOffer[]>,
  /** 이번 주 업무량 (배정/가용 분). API v0.3 외부 API에는 없어서 6-1 표시용으로 둬요 */
  workload: [
    { memberId: 'm1', assignedMinutes: 420, availableMinutes: 600, examAdjusted: false },
    { memberId: 'm2', assignedMinutes: 240, availableMinutes: 540, examAdjusted: false },
    { memberId: 'm3', assignedMinutes: 240, availableMinutes: 300, examAdjusted: true },
  ] as T.Workload[],
  /** 5-5 발언별 전체 기록(A052) 시연용 */
  utterances: {
    items: [
      u('ut1', 'sp1', 0, 9, '오늘은 DB랑 배포 정하고, 로그인 방식까지 얘기해 봐요.', 1),
      u('ut2', 'sp2', 9, 16, 'DB는 MySQL로 가요. 다들 써 봤으니까요.', 2),
      u('ut3', 'sp1', 16, 20, '좋아요, MySQL로 해요.', 3),
      u('ut4', 'sp3', 20, 31, '배포는 학교 서버 말고 AWS로 바꾸는 게 어때요? 학교 서버는 외부 접속이 막혀요.', 4),
      u('ut5', 'sp2', 31, 34, '그럼 AWS로 가요.', 5),
      u('ut6', 'sp1', 34, 41, '메인 화면 디자인은 서연님이 맡아 주실래요?', 6),
      u('ut7', 'sp2', 41, 45, '네, 제가 할게요.', 7),
      u('ut8', 'sp3', 45, 56, '로그인은 세션이랑 JWT 중에 아직 모르겠어요. 다음 회의 때 정해요.', 8),
      u('ut9', 'sp1', 56, 62, 'API 명세서는 제가 쓸게요.', 9),
    ],
    nextCursor: null,
  } as T.UtterancePage,

  /** 7-2 근거 기록용: 리포트 속 할 일 ID → 제목 (시연용, 실제는 A061 할 일 조회) */
  reportTaskTitles: {
    'm1-i0': 'API 명세서 작성',
    'm1-i1': '참가신청서 초안',
    'm1-i2': '발표 자료 만들기',
    'm1-r0': '인증 API 정리',
    'm1-o0': '참가신청서 초안',
    'm1-o1': '인증 API 정리',
    'm1-o2': 'ERD 검토',
    'm1-l0': 'API 명세서 작성',
    'm1-h0': '발표 자료 만들기',
  } as Record<string, string>,

  taskEvents: {
    t1: [
      { id: 'e1', kind: 'FOLLOWUP', actorMemberId: null, occurredAt: '2026-11-26T10:02:00+09:00', summary: '“1단계까지 하셨네요. 마감이 내일인데 나머지는 어때요?”' },
      { id: 'e2', kind: 'REPLY_CLASSIFIED', actorMemberId: 'm1', occurredAt: '2026-11-26T10:15:00+09:00', summary: '“시험 때문에 거의 못 했어요” → 못 함으로 분류 · 재배분 투표 생성' },
    ],
  } as Record<string, T.TaskEvent[]>,

  votes: [
    {
      id: 'v1',
      roomId: 'r1',
      kind: 'REASSIGN',
      title: 'API 명세서 작성 재배분',
      status: 'OPEN',
      closesAt: '2026-11-26T23:59:00+09:00',
      options: [
        { id: 'vo1', label: '마감을 12/1(화)로 미루기', action: 'POSTPONE', count: 0 },
        { id: 'vo2', label: '인증 API만 지훈님이 나눠 맡기', action: 'HANDOVER', count: 1 },
        { id: 'vo3', label: '핵심 API 5개만 먼저 쓰기', action: 'REDUCE_SCOPE', count: 0 },
      ],
      myOptionId: null,
      winningOptionId: null,
      needsOwnerResolution: false,
    },
    {
      id: 'v2',
      roomId: 'r1',
      kind: 'TEAM_RULE',
      title: '회의 시작 규칙',
      status: 'OPEN',
      closesAt: '2026-11-28T21:00:00+09:00',
      options: [
        { id: 'vr1', label: '시작 시간을 30분 늦추기', action: 'ADOPT_RULE', count: 0 },
        { id: 'vr2', label: '늦으면 녹음본으로 따라잡기', action: 'ADOPT_RULE', count: 0 },
      ],
      myOptionId: null,
      winningOptionId: null,
      needsOwnerResolution: false,
    },
  ] as T.Vote[],

  messages: [
    msg('ms1', 'FOLLOWUP', '민영님, API 명세서 진행은 어때요? 마감이 내일(11/27)이에요. 막힌 부분이 있으면 편하게 말해 주세요.', '2026-11-26T10:02:00+09:00', { traceAvailable: true }),
    msg('ms2', 'REPLY', '이번 주 자료구조 시험 때문에 거의 못 했어요. 누가 조금 나눠 주면 좋겠어요.', '2026-11-26T10:15:00+09:00', { senderKind: 'MEMBER', senderMemberId: 'm1' }),
    msg('ms3', 'REASSIGN_VOTE', '재배분 투표를 열었어요. 오늘 안에 골라 주세요.', '2026-11-26T10:16:00+09:00', { voteId: 'v1', traceAvailable: true }),
    msg('ms4', 'RULE_PROPOSAL', '최근 회의 시작이 평균 20분 늦어졌어요. 다 같이 지킬 규칙을 하나 정해 볼까요?', '2026-11-27T21:00:00+09:00', { voteId: 'v2', traceAvailable: true }),
    msg('ms5', 'MEETING_PROPOSAL', '보류된 결정 1건, 막힌 작업 1건이 있어요. 이번 주에 짧게 회의할까요?', '2026-11-27T21:01:00+09:00', { traceAvailable: true }),
  ] as T.Message[],
  traces: {
    ms4: {
      trigger: 'HOURLY',
      steps: [
        { sequence: 1, tool: '1:1 고충 접수', reasonSummary: '유형: 지각 · 원문은 본인만', resultSummary: '성공' },
        { sequence: 2, tool: 'get_attendance_stats', reasonSummary: '최근 3회 회의 평균 20분 늦게 시작', resultSummary: '성공' },
        { sequence: 3, tool: '규칙 제안 초안 작성', reasonSummary: '팀 매니저 에이전트가 선택지 2개를 만들었어요', resultSummary: '성공' },
        { sequence: 4, tool: '검토 에이전트 · 1차', reasonSummary: '반려: “누가 말했는지 짐작돼요”', resultSummary: '거절: REVIEW_FAILED' },
        { sequence: 5, tool: '다시 쓰기 (1/2)', reasonSummary: '팀 전체 평균·횟수로만 말하도록 고쳤어요', resultSummary: '성공' },
        { sequence: 6, tool: '검토 에이전트 · 2차', reasonSummary: '통과: 추정 불가 · 지목 없음', resultSummary: '성공' },
        { sequence: 7, tool: '말한 사람 확인', reasonSummary: '“이렇게 올릴게요” → 승인', resultSummary: '성공' },
        { sequence: 8, tool: 'create_rule_vote', reasonSummary: '오후 9시 팀 대화창에 이름 없이 올렸어요', resultSummary: '성공' },
      ],
      finalAction: 'create_rule_vote',
      review: { passed: true, reasonCategory: null },
    },
  } as Record<string, T.Trace>,

  privateMessages: [
    msg('pm1', 'COMPLAINT', '지훈이 맨날 회의에 늦어서 짜증나요. 근데 직접 말하긴 좀 그래요.', '2026-11-27T19:40:00+09:00', { senderKind: 'MEMBER', senderMemberId: 'm1' }),
    msg('pm2', 'REPLY', '말씀해 주셔서 고마워요. 최근 회의 기록을 보고, 누가 말했는지 모르게 팀 규칙으로 제안해 볼게요.', '2026-11-27T19:41:00+09:00', { approvalId: 'ap1' }),
  ] as T.Message[],
  // A074 응답. 시안 6-6처럼 승인 대기(AWAITING_APPROVAL) 한 건이에요. 원문은 없고 에이전트에게 주는 최소 요약만 있어요.
  complaints: [
    { id: 'c1', category: 'ATTENDANCE', status: 'AWAITING_APPROVAL', mySummary: '회의 시작이 자주 늦어져서 힘들어요', approvalId: 'ap1', resultVoteId: null, nextCheckAt: null },
  ] as T.Complaint[],
  approval: {
    id: 'ap1',
    proposalVersion: 2,
    text: '최근 회의 시작이 평균 20분 늦어졌어요. 다 같이 지킬 규칙을 하나 정해 볼까요?',
    options: ['시작 시간을 30분 늦추기', '늦으면 녹음본으로 따라잡기'],
    contentHash: 'h1',
    status: 'PENDING',
    expiresAt: '2026-11-27T21:00:00+09:00',
  } as T.Approval,

  readiness: {
    items: [
      { rubricItemId: 'rb1', title: '문제 정의', points: 20, status: 'READY', completedTaskCount: 2, totalTaskCount: 2, remainingTaskIds: [] },
      { rubricItemId: 'rb2', title: '발표 구성', points: 20, status: 'INSUFFICIENT', completedTaskCount: 1, totalTaskCount: 2, remainingTaskIds: ['t9'] },
      { rubricItemId: 'rb3', title: '구현 완성도', points: 40, status: 'READY', completedTaskCount: 4, totalTaskCount: 4, remainingTaskIds: [] },
      { rubricItemId: 'rb4', title: '팀 협업', points: 20, status: 'EMPTY', completedTaskCount: 0, totalTaskCount: 0, remainingTaskIds: [] },
    ],
    summary: '평가 항목 4개 중 2개가 준비됐어요',
    checkedAt: '2026-12-14T09:00:00+09:00',
  } as T.Readiness,
  readinessRemaining: { t9: '시연 영상 녹화' } as Record<string, string>,

  report: {
    id: 'rp1',
    version: 1,
    contentHash: 'rh1',
    status: 'PENDING_CONFIRMATION',
    courseName: 'AI Agent 경진대회',
    teamName: 'AI 경진대회 팀',
    periodStart: '2026-11-22',
    periodEnd: '2026-12-17',
    snapshotAt: '2026-12-17T10:00:00+09:00',
    members: [
      rm('m1', '민영', 3, 1, 3, 1, 1, 4, 4, '시험 기간이라 발표 자료를 넘기고, 대신 API 명세를 끝까지 맡았어요.', false),
      rm('m2', '지훈', 5, 1, 6, 0, 0, 4, 4, null, false),
      rm('m3', '서연', 4, 0, 2, 1, 0, 4, 4, null, false),
    ],
    pdfFileId: null,
  } as T.Report,
  lateArrivals: { m1: 1, m2: 0, m3: 1 } as Record<string, number>,
};

function ev(id: string, title: string, location: string, dayOfWeek: number, startTime: string, endTime: string): T.ScheduleEvent {
  return { id, kind: 'CLASS', title, location, recurrence: 'WEEKLY', dayOfWeek, startTime, endTime, timezone: 'Asia/Seoul' };
}
function room(id: string, name: string, deadlineAt: string, progressPercent: number, phase: string): T.Room {
  return { id, name, deadlineAt, timezone: 'Asia/Seoul', phase, version: 1, progressPercent, nextMeetingId: id === 'r1' ? 'm1' : null, nextMilestoneId: id === 'r1' ? 'p3' : null, complaintBatchTime: '21:00', isDemo: id === 'r1' };
}
function ms(id: string, title: string, startsOn: string, dueOn: string, position: number, fixedDeadline = false): T.Milestone {
  return { id, title, startsOn, dueOn, position, fixedDeadline };
}
function pt(milestone: string, n: number, due: string) {
  return Array.from({ length: n }, (_, i) => ({ id: `${milestone}-t${i + 1}`, title: `할 일 ${i + 1}`, dueAt: `${due}T23:59:00+09:00`, rubricItemIds: [] as string[] }));
}
function cand(candidateKey: string, title: string, volunteerMemberId: string | null, dueAt: string, estimatedMinutes: number, requiredSkills: string[]) {
  return { candidateKey, existingTaskId: null, title, description: '', volunteerMemberId, dueAt, requiredSkills, estimatedMinutes, stepTexts: [], rubricItemIds: [] };
}
function task(id: string, title: string, assignee: string | null, dueAt: string, status: T.Task['status'], overdue: boolean, estimatedMinutes: number, steps: string[], done: number, rubricItemIds: string[]): T.Task {
  return {
    id,
    roomId: 'r1',
    title,
    description: null,
    dueAt,
    status,
    overdue,
    version: 1,
    assigneeMemberId: assignee,
    progressPercent: Math.round((done / steps.length) * 100),
    steps: steps.map((text, i) => ({ id: `${id}-s${i + 1}`, text, position: i + 1, completedAt: i < done ? '2026-11-25T20:00:00+09:00' : null, completedByMemberId: i < done ? assignee : null })),
    rubricItemIds,
    milestoneId: null,
    estimatedMinutes,
    requiredSkills: [],
  };
}
// sequence는 BE처럼 숫자 문자열이어야 해요(화면이 BigInt로 비교해요). 'ms3' -> '3'.
function msg(id: string, kind: string, body: string, createdAt: string, extra: Partial<T.Message> = {}): T.Message {
  return { id, roomId: 'r1', sequence: id.replace(/\D/g, '') || '0', senderKind: 'AGENT', senderMemberId: null, kind, body, createdAt, voteId: null, assignmentOfferId: null, approvalId: null, traceAvailable: false, ...extra };
}
function rm(memberId: string, nickname: string, initial: number, received: number, onTime: number, late: number, handed: number, attended: number, total: number, explanation: string | null, confirmed: boolean): T.ReportMember {
  const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${memberId}-${p}${i}`);
  return {
    memberId,
    nickname,
    initialTaskIds: ids('i', initial),
    receivedTaskIds: ids('r', received),
    completedOnTimeTaskIds: ids('o', onTime),
    completedLateTaskIds: ids('l', late),
    handedOverTaskIds: ids('h', handed),
    attendedMeetings: attended,
    totalMeetings: total,
    evidenceEventIds: [],
    explanation,
    confirmed,
  };
}

/** 7-2 근거 기록 시연용: 리포트 속 할 일의 변경 기록(A065 형식)을 만들어요. */
export function mockEvidenceEvents(taskId: string): T.TaskEvent[] {
  const kind = taskId.split('-')[1]?.[0];
  const memberId = taskId.split('-')[0];
  const ev = (n: number, k: string, at: string, summary: string, actor: string | null = memberId): T.TaskEvent => ({ id: `${taskId}-e${n}`, kind: k, actorMemberId: actor, occurredAt: at, summary });
  switch (kind) {
    case 'i':
      return [ev(1, 'ASSIGNED', '2026-11-25T16:10:00+09:00', '회의록 확정 때 처음 배정됨', null)];
    case 'r':
      return [ev(1, 'HANDOVER', '2026-11-27T09:00:00+09:00', '재배분 투표 결과로 넘겨받음', null)];
    case 'o':
      return [ev(1, 'STEP_CHECKED', '2026-11-30T21:40:00+09:00', '체크리스트 마지막 단계 완료'), ev(2, 'COMPLETED', '2026-11-30T21:40:00+09:00', '기한 안에 완료')];
    case 'l':
      return [ev(1, 'DUE_PASSED', '2026-11-28T00:00:00+09:00', '마감 지남', null), ev(2, 'COMPLETED', '2026-11-29T14:05:00+09:00', '마감 다음 날 완료')];
    case 'h':
      return [ev(1, 'VOTE_RESOLVED', '2026-11-26T23:59:00+09:00', '재배분 투표로 지훈님에게 넘김', null)];
    default:
      return [];
  }
}

function u(id: string, speakerId: string, startS: number, endS: number, text: string, sequence: number): T.Utterance {
  return { id, speakerId, startMs: startS * 1000, endMs: endS * 1000, text, sequence };
}
