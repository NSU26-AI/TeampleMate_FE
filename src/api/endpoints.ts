// 03_openapi.json의 외부 API(/api/v1)를 함수로 옮긴 것. 번호는 API 명세서 v0.3의 A번호.
// 2026-12-15 TeampleMate_BE-main 코드와 대조했어요. 백엔드에 아직 없는 API는 NOT_IN_BACKEND 표시를 하고
// 서버에 보내지 않아요(없는 주소는 백엔드가 500으로 답해서 원인을 알 수 없어요). 생기면 표시만 지우면 돼요.
import { downloadFile, newIdempotencyKey, notInBackend, request } from './client';
import type * as T from './types';

const idem = () => newIdempotencyKey();
const r = (roomId: string) => `/api/v1/rooms/${roomId}`;

export const api = {
  // 인증·사용자
  kakaoAuthorizeUrl: () => request<T.LoginUrl>('/api/v1/auth/kakao/authorize'), // A001
  logout: () => request<void>('/api/v1/auth/logout', { method: 'POST' }), // A005
  me: () => request<T.Profile>('/api/v1/users/me'), // A006
  updateMe: (body: T.ProfilePatch) => request<T.Profile>('/api/v1/users/me', { method: 'PATCH', body }), // A007

  // 파일·작업
  uploadFile: (file: Blob, kind: T.Upload['kind'], roomId?: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    if (roomId) form.append('roomId', roomId);
    return request<T.File>('/api/v1/files', { method: 'POST', body: form, idempotencyKey: idem() }); // A008
  },
  fileUrl: (fileId: string) => `/api/v1/files/${fileId}/content`, // A009
  job: (jobId: string) => request<T.Job>(`/api/v1/jobs/${jobId}`), // A010
  retryJob: (jobId: string) => request<T.Accepted>(`/api/v1/jobs/${jobId}/retries`, { method: 'POST', idempotencyKey: idem() }), // A011

  // 시간표·수업 외 일정
  startTimetableRead: (body: T.FileInput) =>
    request<T.Accepted>('/api/v1/users/me/timetables', { method: 'POST', body, idempotencyKey: idem() }), // A012
  currentTimetable: () => request<T.Timetable>('/api/v1/users/me/timetables/current'), // A013
  timetable: (id: string) => request<T.Timetable>(`/api/v1/users/me/timetables/${id}`), // A014
  confirmTimetable: (id: string, body: T.TimetableConfirm) =>
    request<T.Timetable>(`/api/v1/users/me/timetables/${id}/confirmation`, { method: 'PUT', body, idempotencyKey: idem() }), // A015 (백엔드가 Idempotency-Key 필수)
  scheduleEvents: () => notInBackend<T.ScheduleEvent[]>('수업 외 일정(A016)'), // A016 NOT_IN_BACKEND
  addScheduleEvent: (_body: T.ScheduleEventInput) => notInBackend<T.ScheduleEvent>('수업 외 일정 추가(A017)'), // A017 NOT_IN_BACKEND
  updateScheduleEvent: (_id: string, _body: T.ScheduleEventInput) => notInBackend<T.ScheduleEvent>('수업 외 일정 수정(A018)'), // A018 NOT_IN_BACKEND
  deleteScheduleEvent: (_id: string) => notInBackend<void>('수업 외 일정 삭제(A019)'), // A019 NOT_IN_BACKEND

  // 방·초대
  rooms: (cursor?: string) => request<T.RoomPage>('/api/v1/rooms', { query: { cursor } }), // A020
  createRoom: (body: T.RoomInput) => request<T.Room>('/api/v1/rooms', { method: 'POST', body, idempotencyKey: idem() }), // A021
  room: (roomId: string) => request<T.Room>(r(roomId)), // A022
  updateRoom: (roomId: string, body: T.RoomPatch) => request<T.Room>(r(roomId), { method: 'PATCH', body }), // A023
  members: (roomId: string) => request<T.Member[]>(`${r(roomId)}/members`), // A024
  updateMyRoomNickname: (roomId: string, body: T.MemberName) =>
    request<T.Member>(`${r(roomId)}/members/me`, { method: 'PATCH', body }), // A025
  createInvite: (roomId: string) => request<T.Invite>(`${r(roomId)}/invites`, { method: 'POST', idempotencyKey: idem() }), // A026
  revokeInvite: (roomId: string, inviteId: string) =>
    request<void>(`${r(roomId)}/invites/${inviteId}`, { method: 'DELETE' }), // A027
  invitePreview: (token: string) => request<T.InvitePreview>(`/api/v1/invites/${token}`), // A028
  joinRoom: (body: T.JoinRoom) => request<T.Room>('/api/v1/room-memberships', { method: 'POST', body, idempotencyKey: idem() }), // A029
  busySlots: (roomId: string, from: string, to: string) =>
    request<T.BusySlot[]>(`${r(roomId)}/busy-slots`, { query: { from, to } }), // A030

  // 과제·계획
  importAssignment: (_roomId: string, _body: T.AssignmentInput) => notInBackend<T.Accepted>('과제 안내문 읽기(A031)'), // A031 NOT_IN_BACKEND
  assignment: (_roomId: string) => notInBackend<T.Assignment>('과제 안내문 결과(A032)'), // A032 NOT_IN_BACKEND
  confirmAssignment: (_roomId: string, _body: T.AssignmentConfirm) => notInBackend<T.Assignment>('과제 확정(A033)'), // A033 NOT_IN_BACKEND
  generatePlan: (_roomId: string) => notInBackend<T.Accepted>('계획 만들기(A034)'), // A034 NOT_IN_BACKEND
  plan: (_roomId: string) => notInBackend<T.Plan>('계획 보기(A035)'), // A035 NOT_IN_BACKEND
  confirmPlan: (_roomId: string, _body: T.PlanConfirm) => notInBackend<T.Plan>('계획 확정(A036)'), // A036 NOT_IN_BACKEND

  // 회의
  createMeeting: (roomId: string, body: T.MeetingInput) =>
    request<T.Meeting>(`${r(roomId)}/meetings`, { method: 'POST', body, idempotencyKey: idem() }), // A037
  meetings: (roomId: string) => request<T.MeetingPage>(`${r(roomId)}/meetings`), // A038
  meeting: (roomId: string, meetingId: string) => request<T.Meeting>(`${r(roomId)}/meetings/${meetingId}`), // A039
  searchCandidates: (roomId: string, meetingId: string, body: T.CandidateSearch) =>
    request<T.Candidate[]>(`${r(roomId)}/meetings/${meetingId}/candidate-searches`, { method: 'POST', body, idempotencyKey: idem() }), // A040
  createTimeVote: (roomId: string, meetingId: string, body: T.MeetingVoteInput) =>
    request<T.Vote>(`${r(roomId)}/meetings/${meetingId}/time-votes`, { method: 'POST', body, idempotencyKey: idem() }), // A041
  confirmMeeting: (roomId: string, meetingId: string, body: T.MeetingConfirm) =>
    request<T.Meeting>(`${r(roomId)}/meetings/${meetingId}/confirmation`, { method: 'PUT', body, idempotencyKey: idem() }), // A042 (Idempotency-Key 필수)
  downloadCalendar: (roomId: string, meetingId: string) => downloadFile(`${r(roomId)}/meetings/${meetingId}/calendar`, 'meeting.ics'), // A043 (Bearer가 필요해서 링크 대신 받아서 저장)
  updateAgenda: (roomId: string, meetingId: string, body: T.AgendaPatch) =>
    request<T.Meeting>(`${r(roomId)}/meetings/${meetingId}/agenda`, { method: 'PUT', body }), // A044
  participants: (roomId: string, meetingId: string) =>
    request<T.Participant[]>(`${r(roomId)}/meetings/${meetingId}/participants`), // A045
  consentRecording: (roomId: string, meetingId: string) =>
    request<T.Participant>(`${r(roomId)}/meetings/${meetingId}/participants/me/recording-consent`, { method: 'PUT', body: { consent: true } }), // A046
  checkAttendance: (roomId: string, meetingId: string) =>
    request<T.Participant>(`${r(roomId)}/meetings/${meetingId}/participants/me/attendance`, { method: 'PUT' }), // A047
  startRecordingProcess: (roomId: string, meetingId: string, body: T.FileInput) =>
    request<T.Accepted>(`${r(roomId)}/meetings/${meetingId}/recording-processes`, { method: 'POST', body, idempotencyKey: idem() }), // A048
  minutes: (roomId: string, meetingId: string) => request<T.Minutes>(`${r(roomId)}/meetings/${meetingId}/minutes`), // A049
  updateMinutes: (roomId: string, meetingId: string, body: T.MinutesPatch) =>
    request<T.Minutes>(`${r(roomId)}/meetings/${meetingId}/minutes`, { method: 'PUT', body }), // A050
  confirmMinutes: (roomId: string, meetingId: string, body: T.MinutesConfirm) =>
    request<T.Minutes>(`${r(roomId)}/meetings/${meetingId}/minutes/confirmation`, { method: 'PUT', body, idempotencyKey: idem() }), // A051 (Idempotency-Key 필수)
  utterances: (roomId: string, meetingId: string, cursor?: string) =>
    request<T.UtterancePage>(`${r(roomId)}/meetings/${meetingId}/utterances`, { query: { cursor } }), // A052
  mapSpeaker: (roomId: string, meetingId: string, speakerId: string, body: T.SpeakerMap) =>
    request<T.Speaker>(`${r(roomId)}/meetings/${meetingId}/speakers/${speakerId}`, { method: 'PUT', body }), // A053
  devilCards: (_roomId: string, _meetingId: string) => notInBackend<T.DevilCard[]>('반대 의견 카드(A054)'), // A054 NOT_IN_BACKEND
  respondDevilCard: (_roomId: string, _meetingId: string, _cardId: string, _body: T.DevilAction) => notInBackend<T.DevilCard>('반대 의견 카드 답하기(A055)'), // A055 NOT_IN_BACKEND

  // 할 일
  tasks: (roomId: string, cursor?: string) => request<T.TaskPage>(`${r(roomId)}/tasks`, { query: { cursor } }), // A056
  addTask: (roomId: string, body: T.TaskInput) => request<T.Task>(`${r(roomId)}/tasks`, { method: 'POST', body, idempotencyKey: idem() }), // A057
  task: (roomId: string, taskId: string) => request<T.Task>(`${r(roomId)}/tasks/${taskId}`), // A058
  updateTask: (roomId: string, taskId: string, body: T.TaskPatch) => request<T.Task>(`${r(roomId)}/tasks/${taskId}`, { method: 'PATCH', body }), // A059
  suggestSteps: (roomId: string, body: { title: string; description?: string }) =>
    request<{ stepTexts: string[] }>(`${r(roomId)}/task-step-suggestions`, { method: 'POST', body, idempotencyKey: idem() }), // A060
  setSteps: (roomId: string, taskId: string, body: T.StepTexts) => request<T.Task>(`${r(roomId)}/tasks/${taskId}/steps`, { method: 'PUT', body }), // A061
  checkStep: (roomId: string, taskId: string, stepId: string, body: T.StepCheck) =>
    request<T.Task>(`${r(roomId)}/tasks/${taskId}/steps/${stepId}/completion`, { method: 'PUT', body }), // A062
  offers: (roomId: string, taskId: string) => request<T.AssignmentOffer[]>(`${r(roomId)}/tasks/${taskId}/assignment-offers`), // A063
  respondOffer: (roomId: string, taskId: string, offerId: string, body: T.OfferResponse) =>
    request<T.AssignmentOffer>(`${r(roomId)}/tasks/${taskId}/assignment-offers/${offerId}/response`, { method: 'POST', body, idempotencyKey: idem() }), // A064
  taskEvents: (roomId: string, taskId: string) => request<T.TaskEventPage>(`${r(roomId)}/tasks/${taskId}/events`), // A065

  // 투표
  votes: (roomId: string) => request<T.VotePage>(`${r(roomId)}/votes`), // A066
  vote: (roomId: string, voteId: string) => request<T.Vote>(`${r(roomId)}/votes/${voteId}`), // A067
  castBallot: (roomId: string, voteId: string, body: T.Ballot) => request<T.Vote>(`${r(roomId)}/votes/${voteId}/ballots/me`, { method: 'PUT', body }), // A068
  resolveVote: (roomId: string, voteId: string, body: T.Ballot) =>
    request<T.Vote>(`${r(roomId)}/votes/${voteId}/resolution`, { method: 'POST', body, idempotencyKey: idem() }), // A069 동률일 때 방장이 고르기

  // 대화·고충
  messages: (roomId: string, cursor?: string) => request<T.MessagePage>(`${r(roomId)}/messages`, { query: { cursor } }), // A070
  sendMessage: (roomId: string, body: T.MessageInput) => request<T.Message>(`${r(roomId)}/messages`, { method: 'POST', body, idempotencyKey: idem() }), // A071
  privateMessages: (roomId: string) => request<T.MessagePage>(`${r(roomId)}/private-messages/me`), // A072
  sendPrivateMessage: (roomId: string, body: T.MessageInput) =>
    request<T.Message>(`${r(roomId)}/private-messages/me`, { method: 'POST', body, idempotencyKey: idem() }), // A073
  // A074: 봉투 없는 배열(최신순). 제보자 본인 것만 와요. 원문은 응답에 없어요.
  myComplaints: (roomId: string) => request<T.Complaint[]>(`${r(roomId)}/complaints/me`), // A074
  approval: (roomId: string, approvalId: string) => request<T.Approval>(`${r(roomId)}/approvals/me/${approvalId}`), // A076
  respondApproval: (roomId: string, approvalId: string, body: T.ApprovalResponse) =>
    request<T.Approval>(`${r(roomId)}/approvals/me/${approvalId}/response`, { method: 'PUT', body, idempotencyKey: idem() }), // A077 (Idempotency-Key 필수)
  trace: (roomId: string, messageId: string) => request<T.Trace>(`${r(roomId)}/messages/${messageId}/trace`), // A078

  // 제출 전 점검·리포트
  runReadinessCheck: (_roomId: string) => notInBackend<T.Readiness>('제출 전 점검 실행(A079)'), // A079 NOT_IN_BACKEND
  readiness: (_roomId: string) => notInBackend<T.Readiness>('제출 전 점검(A080)'), // A080 NOT_IN_BACKEND
  createReport: (roomId: string, body: T.ReportInput) => request<T.Report>(`${r(roomId)}/reports`, { method: 'POST', body, idempotencyKey: idem() }), // A081
  report: (roomId: string, reportId: string) => request<T.Report>(`${r(roomId)}/reports/${reportId}`), // A082
  saveMyExplanation: (roomId: string, reportId: string, body: T.ReportExplanation) =>
    request<T.Report>(`${r(roomId)}/reports/${reportId}/my-explanation`, { method: 'PUT', body }), // A083
  confirmMyReport: (roomId: string, reportId: string, body: T.ReportConfirm) =>
    request<T.Report>(`${r(roomId)}/reports/${reportId}/my-confirmation`, { method: 'PUT', body }), // A084

  // 푸시·데모
  pushPublicKey: () => notInBackend<T.PushPublicKey>('알림 공개키(A086)'), // A086 NOT_IN_BACKEND
  subscribePush: (_body: T.PushInput) => notInBackend<T.PushResult>('알림 구독(A087)'), // A087 NOT_IN_BACKEND
  demoAdvance: (roomId: string, body: T.DemoAdvance) =>
    request<T.DemoResult>(`${r(roomId)}/demo/advance`, { method: 'POST', body, idempotencyKey: idem() }), // A089
  // 데모 "다음 상황으로": 다음 예정 상황(투표 마감·할 일 마감 이틀 전·마감·정기 점검)의 시각으로 바로 이동. 본문 없음, 방장 전용.
  demoNext: (roomId: string) =>
    request<T.DemoNextResult>(`${r(roomId)}/demo/next`, { method: 'POST', idempotencyKey: idem() }),
};
