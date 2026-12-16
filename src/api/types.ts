/* 자동 생성: 03_openapi.json components.schemas → TypeScript. 직접 고치지 말고 tools/gen_types.py로 다시 만드세요. */

export interface Error {
  code: string;
  message: string;
  requestId: string;
  fieldErrors: Array<{
    field: string;
    reason: string;
  }>;
}

export interface Accepted {
  /** 문자열 BIGINT ID */
  jobId: string;
  status: "QUEUED" | "RUNNING";
  pollAfterMs: 2000;
}

export interface Job {
  /** 문자열 BIGINT ID */
  id: string;
  kind: string;
  status: "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED";
  stage: string | null;
  resourceType: string | null;
  resourceId: string | null;
  errorCode: string | null;
  manualEntryAvailable: boolean;
}

export interface LoginUrl {
  authorizeUrl: string;
}

export interface Csrf {
  csrfToken: string;
}

export interface Token {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
}

export interface Profile {
  /** 문자열 BIGINT ID */
  id: string;
  /** 팀원이 알아볼 이름 */
  nickname: string;
  skills: Array<string>;
  notificationEnabled: boolean;
}

export interface ProfilePatch {
  /** 팀원이 알아볼 이름 */
  nickname?: string;
  skills?: Array<string>;
  notificationEnabled?: boolean;
}

export interface File {
  /** 문자열 BIGINT ID */
  id: string;
  kind: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  state: string;
}

export interface Upload {
  file: string;
  kind: "TIMETABLE" | "ASSIGNMENT" | "RUBRIC" | "RECORDING";
  /** 문자열 BIGINT ID */
  roomId?: string;
}

export interface FileInput {
  /** 문자열 BIGINT ID */
  fileId: string;
}

/** WEEKLY는 dayOfWeek,startTime,endTime,validFrom,validUntil 필수. ONCE는 startsAt,endsAt 필수. 종료는 시작 이후. 자정을 넘는 반복 일정은 두 행으로 나누는 제안. */
export interface ScheduleEventInput {
  kind: "CLASS" | "WORK" | "CLUB" | "EXAM" | "ETC";
  title: string;
  location?: string;
  recurrence: "WEEKLY" | "ONCE";
  dayOfWeek?: number;
  /** HH:mm */
  startTime?: string;
  /** HH:mm */
  endTime?: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  startsAt?: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  endsAt?: string;
  validFrom?: string;
  validUntil?: string;
  timezone: string;
}

export interface ScheduleEvent {
  /** 문자열 BIGINT ID */
  id: string;
  kind: "CLASS" | "WORK" | "CLUB" | "EXAM" | "ETC";
  title: string;
  location?: string;
  recurrence: "WEEKLY" | "ONCE";
  dayOfWeek?: number;
  /** HH:mm */
  startTime?: string;
  /** HH:mm */
  endTime?: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  startsAt?: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  endsAt?: string;
  validFrom?: string;
  validUntil?: string;
  timezone: string;
}

export interface Timetable {
  /** 문자열 BIGINT ID */
  id: string;
  state: "DRAFT" | "CONFIRMED" | "ARCHIVED";
  version: number;
  events: Array<ScheduleEvent>;
}

/** CLASS만 허용. 전체 수정본을 원자적으로 확정. 예전 CONFIRMED는 ARCHIVED로 변경. */
export interface TimetableConfirm {
  version: number;
  events: Array<ScheduleEventInput>;
}

export interface RoomInput {
  name: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  deadlineAt: string;
  /** 기본 Asia/Seoul */
  timezone?: string;
  /** 팀원이 알아볼 이름 */
  nickname: string;
  shareSchedule: true;
  acceptContributionNotice: true;
}

export interface Room {
  /** 문자열 BIGINT ID */
  id: string;
  name: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  deadlineAt: string;
  timezone: string;
  phase: string;
  version: number;
  progressPercent: number;
  nextMeetingId: string | null;
  nextMilestoneId: string | null;
  complaintBatchTime: string;
  isDemo: boolean;
}

export interface RoomPage {
  items: Array<Room>;
  nextCursor: string | null;
}

export interface RoomPatch {
  version: number;
  name?: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  deadlineAt?: string;
  /** HH:mm; Asia/Seoul 등 room timezone 적용 */
  complaintBatchTime?: string;
}

export interface Member {
  /** 문자열 BIGINT ID */
  id: string;
  /** 팀원이 알아볼 이름 */
  nickname: string;
  role: "OWNER" | "MEMBER";
  status: "ACTIVE" | "LEFT";
  skills: Array<string>;
}

export interface MemberName {
  /** 팀원이 알아볼 이름 */
  nickname: string;
}

/** QR 이미지는 프론트가 url로 생성. 저장은 토큰 해시만. */
export interface Invite {
  /** 문자열 BIGINT ID */
  id: string;
  url: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  expiresAt: string;
}

export interface InvitePreview {
  roomName: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  deadlineAt: string;
  contributionNotice: string;
}

export interface JoinRoom {
  token: string;
  /** 팀원이 알아볼 이름 */
  nickname: string;
  shareSchedule: true;
  acceptContributionNotice: true;
}

/** 과목명·위치·일정 종류 없음. */
export interface BusySlot {
  /** 문자열 BIGINT ID */
  memberId: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  startsAt: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  endsAt: string;
}

/** sourceFileIds 또는 sourceText 중 하나 이상. PDF/이미지 파일만. RUBRIC 파일은 선택. */
export interface AssignmentInput {
  sourceFileIds?: Array<string>;
  sourceText?: string;
}

export interface RubricInput {
  /** 문자열 BIGINT ID */
  id?: string;
  title: string;
  points?: number | null;
  criteria?: string;
}

export interface DeliverableInput {
  /** 문자열 BIGINT ID */
  id?: string;
  title: string;
  description?: string;
}

export interface FixedDeadline {
  title: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  dueAt: string;
}

export interface AssignmentConfirm {
  version: number;
  title: string;
  goal: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  deadlineAt: string;
  intermediateDeadlines: Array<FixedDeadline>;
  deliverables: Array<DeliverableInput>;
  rubricItems: Array<RubricInput>;
}

/** 추출 초안은 누락 필드를 null로 표현할 수 있다. content는 확인용 확정 입력과 같은 의미이며 DRAFT에서는 별도 draft 필드를 사용한다. */
export interface Assignment {
  /** 문자열 BIGINT ID */
  id: string;
  state: "DRAFT" | "CONFIRMED";
  version: number;
  draft: {
    title: string | null;
    goal: string | null;
    deadlineAt: string | null;
    intermediateDeadlines: Array<FixedDeadline>;
    deliverables: Array<DeliverableInput>;
    rubricItems: Array<RubricInput>;
  };
  confirmed: AssignmentConfirm | null;
}

export interface Milestone {
  /** 문자열 BIGINT ID */
  id: string;
  title: string;
  startsOn: string;
  dueOn: string;
  fixedDeadline: boolean;
  position: number;
}

export interface Plan {
  /** 문자열 BIGINT ID */
  assignmentId: string;
  version: number;
  state: "DRAFT" | "CONFIRMED";
  milestones: Array<Milestone>;
  tasks: Array<{
    /** 문자열 BIGINT ID */
    id: string;
    title: string;
    /** UTC 저장; offset을 포함한 ISO 8601 */
    dueAt: string;
    rubricItemIds: Array<string>;
  }>;
}

/** 수정 날짜는 고정 중간 마감과 최종 제출 여유 2일을 재검증. 업무는 task API로 조정. 초안은 담당자 없이 생성되며 확정 전 팔로업·배분 대상 제외. */
export interface PlanConfirm {
  version: number;
  milestones: Array<{
    /** 문자열 BIGINT ID */
    id: string;
    title: string;
    startsOn: string;
    dueOn: string;
  }>;
}

export interface MeetingInput {
  agendaItems?: Array<string>;
  expectedMemberIds: Array<string>;
}

export interface Meeting {
  /** 문자열 BIGINT ID */
  id: string;
  /** 문자열 BIGINT ID */
  roomId: string;
  status: string;
  startsAt: string | null;
  endsAt: string | null;
  location: string | null;
  version: number;
  agendaItems: Array<{
    /** 문자열 BIGINT ID */
    id: string;
    text: string;
    sourceKind: string;
  }>;
}

export interface MeetingPage {
  items: Array<Meeting>;
  nextCursor: string | null;
}

export interface CandidateSearch {
  /** UTC 저장; offset을 포함한 ISO 8601 */
  from: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  to: string;
  durationMinutes: number;
  /** HH:mm */
  dayStart: string;
  /** HH:mm */
  dayEnd: string;
  includeWeekends: boolean;
}

export interface Candidate {
  /** 문자열 BIGINT ID */
  id: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  startsAt: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  endsAt: string;
  relaxation: "NONE" | "LATE_JOIN" | "SHORTEN";
  lateMemberId: string | null;
  lateJoinAt: string | null;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  expiresAt: string;
}

export interface MeetingVoteInput {
  candidateIds: Array<string>;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  closesAt: string;
}

/** 시작·종료는 채택된 회의 시간 투표 결과만 사용. 장소·안건을 보완하고 SCHEDULED 확정. */
export interface MeetingConfirm {
  version: number;
  location?: string;
  agendaItems?: Array<string>;
}

export interface Participant {
  /** 문자열 BIGINT ID */
  memberId: string;
  recordingConsented: boolean;
  arrivedAt: string | null;
  attendanceStatus: "PENDING" | "ON_TIME" | "LATE" | "UNKNOWN";
}

export interface Consent {
  consent: true;
}

export interface AgendaPatch {
  version: number;
  items: Array<{
    /** 문자열 BIGINT ID */
    id?: string;
    text: string;
  }>;
}

export interface Speaker {
  /** 문자열 BIGINT ID */
  id: string;
  speakerKey: string;
  memberId: string | null;
  mappingSource: "UNMAPPED" | "AI_GUESS" | "MANUAL";
}

export interface SpeakerMap {
  memberId: string | null;
}

export interface Decision {
  /** 문자열 BIGINT ID */
  id: string;
  text: string;
  status: "DECIDED" | "DEFERRED";
  sourceUtteranceIds: Array<string>;
  conflictsWithId: string | null;
}

export interface Minutes {
  /** 문자열 BIGINT ID */
  id: string;
  version: number;
  state: "DRAFT" | "CONFIRMED";
  summary: string;
  decisions: Array<Decision>;
  speakers: Array<Speaker>;
  taskCandidates: Array<{
    candidateKey: string;
    existingTaskId: string | null;
    title: string;
    description: string;
    volunteerMemberId: string | null;
    /** UTC 저장; offset을 포함한 ISO 8601 */
    dueAt: string;
    requiredSkills: Array<string>;
    estimatedMinutes: number;
    stepTexts: Array<string>;
    rubricItemIds: Array<string>;
  }>;
}

export interface MinutesPatch {
  version: number;
  summary: string;
  decisions: Array<{
    /** 문자열 BIGINT ID */
    id?: string;
    text: string;
    status: "DECIDED" | "DEFERRED";
    sourceUtteranceIds: Array<string>;
  }>;
}

/** 확인된 할 일 후보만 생성/연결; 중복키 거절. 확정 후 배분 단계 트리거. */
export interface MinutesConfirm {
  version: number;
  acceptedCandidateKeys: Array<string>;
  existingTaskLinks: Array<{
    candidateKey: string;
    /** 문자열 BIGINT ID */
    taskId: string;
  }>;
}

export interface Utterance {
  /** 문자열 BIGINT ID */
  id: string;
  /** 문자열 BIGINT ID */
  speakerId: string;
  startMs: number;
  endMs: number;
  text: string;
  sequence: number;
}

export interface UtterancePage {
  items: Array<Utterance>;
  nextCursor: string | null;
}

export interface DevilCard {
  /** 문자열 BIGINT ID */
  id: string;
  /** 문자열 BIGINT ID */
  decisionId: string;
  question: string;
  status: string;
}

export interface DevilAction {
  action: "DISMISS" | "ADD_TO_AGENDA";
}

/** proposeToMemberId도 자동 수락이 아닌 담당 제안. 관련 평가 항목이 없는 P0 방은 rubricItemIds 생략. */
export interface TaskInput {
  title: string;
  description?: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  dueAt: string;
  /** 문자열 BIGINT ID */
  milestoneId?: string;
  rubricItemIds?: Array<string>;
  requiredSkills: Array<string>;
  estimatedMinutes: number;
  stepTexts: Array<string>;
  /** 문자열 BIGINT ID */
  proposeToMemberId?: string;
}

export interface TaskPatch {
  version: number;
  title?: string;
  description?: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  dueAt?: string;
  rubricItemIds?: Array<string>;
  requiredSkills?: Array<string>;
  estimatedMinutes?: number;
}

export interface TaskStep {
  /** 문자열 BIGINT ID */
  id: string;
  text: string;
  position: number;
  completedAt: string | null;
  completedByMemberId: string | null;
}

export interface Task {
  /** 문자열 BIGINT ID */
  id: string;
  /** 문자열 BIGINT ID */
  roomId: string;
  title: string;
  description: string | null;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  dueAt: string;
  status: "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";
  overdue: boolean;
  version: number;
  assigneeMemberId: string | null;
  progressPercent: number;
  steps: Array<TaskStep>;
  rubricItemIds: Array<string>;
  milestoneId: string | null;
  estimatedMinutes: number;
  requiredSkills: Array<string>;
}

export interface TaskPage {
  items: Array<Task>;
  nextCursor: string | null;
}

/** 전체 교체. 완료된 단계 삭제/변경 시 업무 재개 및 변경 이력 생성; 담당자 또는 방장만. */
export interface StepTexts {
  version: number;
  steps: Array<{
    /** 문자열 BIGINT ID */
    id?: string;
    text: string;
  }>;
}

export interface StepCheck {
  version: number;
  completed: boolean;
}

export interface AssignmentOffer {
  /** 문자열 BIGINT ID */
  id: string;
  /** 문자열 BIGINT ID */
  taskId: string;
  /** 문자열 BIGINT ID */
  memberId: string;
  status: "PROPOSED" | "ACCEPTED" | "REJECTED" | "SUPERSEDED";
  reason: string;
  score: number;
  scoreRuleVersion: string;
}

export interface OfferResponse {
  decision: "ACCEPT" | "REJECT";
  reason?: string;
}

export interface TaskEvent {
  /** 문자열 BIGINT ID */
  id: string;
  kind: string;
  actorMemberId: string | null;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  occurredAt: string;
  summary: string;
}

export interface TaskEventPage {
  items: Array<TaskEvent>;
  nextCursor: string | null;
}

/** POSTPONE는 newDueAt, HANDOVER는 targetMemberId, REDUCE_SCOPE는 remainingStepIds와 newStepTexts 필수. 관계없는 매개변수는 거절. */
export interface VoteOptionInput {
  label: string;
  action: "POSTPONE" | "HANDOVER" | "REDUCE_SCOPE" | "ADOPT_RULE";
  /** UTC 저장; offset을 포함한 ISO 8601 */
  newDueAt?: string;
  /** 문자열 BIGINT ID */
  targetMemberId?: string;
  remainingStepIds?: Array<string>;
  newStepTexts?: Array<string>;
}

/** 익명 고충 출처 및 투표자 이름은 반환하지 않는다. 집계값만 공개하는 제안. */
export interface Vote {
  /** 문자열 BIGINT ID */
  id: string;
  /** 문자열 BIGINT ID */
  roomId: string;
  kind: "MEETING_TIME" | "REASSIGN" | "TEAM_RULE";
  title: string;
  status: "OPEN" | "CLOSED" | "APPLIED" | "CANCELLED";
  /** UTC 저장; offset을 포함한 ISO 8601 */
  closesAt: string;
  options: Array<{
    /** 문자열 BIGINT ID */
    id: string;
    label: string;
    action: string;
    count: number;
  }>;
  myOptionId: string | null;
  winningOptionId: string | null;
  needsOwnerResolution: boolean;
}

export interface VotePage {
  items: Array<Vote>;
  nextCursor: string | null;
}

export interface Ballot {
  /** 문자열 BIGINT ID */
  optionId: string;
}

/** POSTPONE,HANDOVER,REDUCE_SCOPE 각 1개. 실행 매개변수를 생성 전에 검증. */
export interface ReassignVote {
  /** 문자열 BIGINT ID */
  taskId: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  closesAt: string;
  options: Array<VoteOptionInput>;
}

/** PRIVATE에서 text는 제보자 원문으로만 저장; 분류 후 최소 요약만 AI에 전달. */
export interface MessageInput {
  text: string;
  /** 문자열 BIGINT ID */
  replyToMessageId?: string;
}

export interface Message {
  /** 문자열 BIGINT ID */
  id: string;
  /** 문자열 BIGINT ID */
  roomId: string;
  sequence: string;
  senderKind: string;
  senderMemberId: string | null;
  kind: string;
  body: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  createdAt: string;
  voteId: string | null;
  assignmentOfferId: string | null;
  approvalId: string | null;
  traceAvailable: boolean;
}

export interface MessagePage {
  items: Array<Message>;
  nextCursor: string | null;
}

/** 제보자 본인만 조회. 팀 목록·관리자 목록 제공 안 함. */
export interface Complaint {
  /** 문자열 BIGINT ID */
  id: string;
  /** ATTENDANCE, DELAY, WORKLOAD, NO_RESPONSE, UNVERIFIABLE. 분류 전에는 BE가 UNCLASSIFIED를 줘요. */
  category: string;
  /** RECEIVED, VERIFIED, UNVERIFIED, REVIEWING, AWAITING_APPROVAL, APPROVED, REJECTED, EXPIRED, PUBLISHED, RESOLVED */
  status: string;
  mySummary: string | null;
  approvalId: string | null;
  resultVoteId: string | null;
  nextCheckAt: string | null;
}

export interface Approval {
  /** 문자열 BIGINT ID */
  id: string;
  proposalVersion: number;
  text: string;
  options: Array<string>;
  contentHash: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED";
  /** UTC 저장; offset을 포함한 ISO 8601 */
  expiresAt: string;
}

export interface ApprovalResponse {
  proposalVersion: number;
  contentHash: string;
  decision: "APPROVE" | "REJECT";
}

/** 팀 공개판은 고충 출처·제보자·원시 근거·시각 제거. 타인의 PRIVATE 실행은 404. 고충 존재를 드러내는 실행 ID 연결도 팀 메시지에서 숨긴다. */
export interface Trace {
  trigger: string;
  steps: Array<{
    sequence: number;
    tool: string;
    reasonSummary: string;
    resultSummary: string;
  }>;
  finalAction: string;
  review: ReviewSummary | null;
}

export interface ReviewSummary {
  passed: boolean;
  reasonCategory: string | null;
}

/** 준비 상태는 연결 업무 완료 여부이며 제출물 품질/실제 점수를 보증하지 않음. 연결 업무 0이면 EMPTY, 전부 완료면 READY, 나머지는 INSUFFICIENT. */
export interface Readiness {
  items: Array<{
    /** 문자열 BIGINT ID */
    rubricItemId: string;
    title: string;
    points: number | null;
    status: "READY" | "INSUFFICIENT" | "EMPTY";
    completedTaskCount: number;
    totalTaskCount: number;
    remainingTaskIds: Array<string>;
  }>;
  summary: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  checkedAt: string;
}

export interface ReportInput {
  courseName: string;
  periodStart: string;
  periodEnd: string;
}

export interface ReportMember {
  /** 문자열 BIGINT ID */
  memberId: string;
  nickname: string;
  initialTaskIds: Array<string>;
  receivedTaskIds: Array<string>;
  completedOnTimeTaskIds: Array<string>;
  completedLateTaskIds: Array<string>;
  handedOverTaskIds: Array<string>;
  attendedMeetings: number;
  totalMeetings: number;
  evidenceEventIds: Array<string>;
  explanation: string | null;
  confirmed: boolean;
}

export interface Report {
  /** 문자열 BIGINT ID */
  id: string;
  version: number;
  contentHash: string;
  status: string;
  courseName: string;
  teamName: string;
  periodStart: string;
  periodEnd: string;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  snapshotAt: string;
  members: Array<ReportMember>;
  pdfFileId: string | null;
}

export interface ReportExplanation {
  contentHash: string;
  explanation: string;
}

export interface ReportConfirm {
  contentHash: string;
}

export interface PushInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface PushResult {
  /** 문자열 BIGINT ID */
  id: string;
  enabled: boolean;
}

export interface PushPublicKey {
  publicKey: string;
}

export interface DemoAdvance {
  days: number;
}

export interface DemoResult {
  /** UTC 저장; offset을 포함한 ISO 8601 */
  roomNow: string;
  triggerCount: number;
  runIds: Array<string>;
}

/** 데모 "다음 상황으로" 이동 결과. 방장 전용 POST /rooms/{roomId}/demo/next 의 응답이에요. */
export interface DemoNextResult {
  /** 이동한 뒤의 방 시각. UTC 저장; offset을 포함한 ISO 8601 */
  roomNow: string;
  /** 이동하는 동안 실행된 트리거 수 */
  triggerCount: number;
  runIds: Array<string>;
  /** 어떤 예정 상황으로 이동했는지. null이면 건너뛸 예정이 없어 이동하지 않은 거예요. */
  eventKind: 'VOTE_CLOSE' | 'TASK_DUE_SOON' | 'TASK_OVERDUE' | 'TASK_RISKY' | 'SCHEDULED_CHECK' | null;
}

export interface Version {
  version: number;
}

export interface RunContext {
  /** 문자열 BIGINT ID */
  runId: string;
  /** 문자열 BIGINT ID */
  roomId: string;
}

export interface RiskyTask {
  /** 문자열 BIGINT ID */
  taskId: string;
  riskScore: number;
  reasons: Array<string>;
  assigneeMemberId: string | null;
  /** UTC 저장; offset을 포함한 ISO 8601 */
  dueAt: string;
}

export interface Workload {
  /** 문자열 BIGINT ID */
  memberId: string;
  availableMinutes: number;
  assignedMinutes: number;
  examAdjusted: boolean;
}

export interface RankedAssignee {
  /** 문자열 BIGINT ID */
  memberId: string;
  score: number;
  ruleVersion: string;
  factors: {
    skillMatch: number;
    availableMinutes: number;
    assignedMinutes: number;
  };
}

export interface MemoryHit {
  sourceType: "DECISION" | "UTTERANCE";
  /** 문자열 BIGINT ID */
  sourceId: string;
  /** 문자열 BIGINT ID */
  meetingId: string;
  text: string;
  version: number;
}

/** 지각 비율 분모와 미체크 수를 분리. 상세 멤버별 수치는 팀 메시지로 직렬화 금지. */
export interface AttendanceStats {
  meetingCount: number;
  observedArrivalCount: number;
  unknownCount: number;
  lateCount: number;
  averageDelayMinutes: number;
}

export interface ToolMessageInput {
  /** 문자열 BIGINT ID */
  roomId: string;
  /** 문자열 BIGINT ID */
  runId: string;
  /** 문자열 BIGINT ID */
  memberId?: string;
  /** 문자열 BIGINT ID */
  taskId?: string;
  kind: "FOLLOWUP" | "SUMMARY";
  text: string;
}

/** 분류 저장과 도메인 효과는 코드가 적용. DONE는 단계 완료 이력, BLOCKED는 연결 메시지, CANNOT는 후속 투표를 위한 상태. 동일 답장 재분류는 중복 효과 금지. */
export interface ReplyClassInput {
  /** 문자열 BIGINT ID */
  roomId: string;
  /** 문자열 BIGINT ID */
  runId: string;
  /** 문자열 BIGINT ID */
  replyMessageId: string;
  classification: "DONE" | "PROGRESS" | "BLOCKED" | "CANNOT";
  /** 문자열 BIGINT ID */
  connectedMemberId?: string;
}

/** evidenceIds의 실제 종류·방·관측값은 서버가 재조회. 요청자가 evidence를 발명할 수 없음. */
export interface ProposalDraftInput {
  /** 문자열 BIGINT ID */
  roomId: string;
  /** 문자열 BIGINT ID */
  runId: string;
  /** 문자열 BIGINT ID */
  complaintId?: string;
  source: "COMPLAINT" | "DATA_PATTERN";
  text: string;
  options: Array<string>;
  evidenceIds: Array<string>;
}

export interface Proposal {
  /** 문자열 BIGINT ID */
  id: string;
  version: number;
  contentHash: string;
  status: string;
}

export interface ProposalKey {
  /** 문자열 BIGINT ID */
  roomId: string;
  /** 문자열 BIGINT ID */
  runId: string;
  /** 문자열 BIGINT ID */
  proposalId: string;
  version: number;
  contentHash: string;
}

export interface ReviewResult {
  passed: boolean;
  failureReasons: Array<"REPORTER_INFERENCE" | "TARGETING" | "EVIDENCE_MISMATCH">;
}

/** 수신자는 run capability에 묶인 제보자로 서버가 결정. 임의 memberId를 받지 않는다. */
export interface PrivateReplyInput {
  /** 문자열 BIGINT ID */
  roomId: string;
  /** 문자열 BIGINT ID */
  runId: string;
  text: string;
}

export interface AgentRoomState {
  room: Room;
  assignment: Assignment | null;
  milestones: Array<Milestone>;
  pendingDecisions: Array<Decision>;
  lastMeetingAt: string | null;
}

