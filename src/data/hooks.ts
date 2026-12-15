// 화면이 쓰는 데이터 훅. VITE_API_BASE_URL이 있으면 실제 API(A001~A089)를, 없으면 시연용 데이터(mocks/db.ts)를 써요.
// 화면 코드는 어느 쪽인지 몰라도 돼요.
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { api } from '../api/endpoints';
import { ApiError, USE_MOCK, waitForJob } from '../api/client';
import type * as T from '../api/types';
import { db, ME_MEMBER_ID, mockEvidenceEvents } from '../mocks/db';

const live = !USE_MOCK;
const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));
async function mock<V>(value: V | (() => V)): Promise<V> {
  await wait();
  const v = typeof value === 'function' ? (value as () => V)() : value;
  return structuredClone(v);
}
function q<V>(key: QueryKey, liveFn: () => Promise<V>, mockValue: V | (() => V), enabled = true, staleTime?: number) {
  return useQuery({
    queryKey: key,
    queryFn: () => (live ? liveFn() : mock(mockValue)),
    enabled,
    // 화면에서 캐시를 직접 고치는 값(예: 시간표 초안 편집)은 화면이 다시 열려도 서버 값으로 덮어쓰지 않게 staleTime을 길게 줘요.
    staleTime,
    // 401·403·404 같은 4xx는 다시 불러도 같은 결과라 재시도하지 않아요(기본값은 3번 재시도라 오류 화면이 7초쯤 늦게 떠요).
    retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
  });
}

/** 실제 API 모드에서 로그인이 안 된 상태(내 정보가 401)인지. 로그인 화면으로 보낼 때 써요. */
export function useLoggedOut(): boolean {
  const me = useMe();
  return live && me.error instanceof ApiError && me.error.status === 401;
}
function useAct<I, O>(liveFn: (input: I) => Promise<O>, mockFn: (input: I) => O, invalidate: QueryKey[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: I) => (live ? liveFn(input) : (await wait(), mockFn(input))),
    onSuccess: () => invalidate.forEach((k) => qc.invalidateQueries({ queryKey: k })),
  });
}

/** Job에는 진행률이 없어서 상태로 대략 보여줘요 */
function jobPercent(j: T.Job) {
  return j.status === 'SUCCEEDED' ? 100 : j.status === 'RUNNING' ? 60 : 15;
}

/**
 * 지금 로그인한 사람의 이 방 멤버 ID. 시연용 데이터에서는 민영(m1)이에요.
 * 실제 API(Profile·Member)에는 둘을 잇는 필드가 없어서, 내 프로필 닉네임과 같은 멤버를 찾아 기억해 둬요.
 * (방 안에서 닉네임은 유일해요, A029). 아직 못 찾았으면 빈 문자열이라 '내 것'으로 잘못 표시되지 않아요.
 */
let liveMyNickname = '';
let liveMyMemberId = '';
export const myMemberId = () => (live ? liveMyMemberId : ME_MEMBER_ID);
export const isMock = USE_MOCK;

// ── 사용자 ───────────────────────────────────────────
export const useMe = () =>
  q(['me'], () => api.me().then((me) => ((liveMyNickname = me.nickname), me)), () => db.profile);
export const useUpdateMe = () =>
  useAct((b: T.ProfilePatch) => api.updateMe(b), (b) => (Object.assign(db.profile, b), (db.firstLogin = false), db.profile), [['me']]);

// ── 시간표 ───────────────────────────────────────────
export const useTimetable = (enabled = true) => q(['timetable'], api.currentTimetable, () => db.timetable, enabled);
/** 시간표 읽기 작업이 만든 초안(DRAFT)의 ID를 담아 두는 곳. 확정(A015) 전에는 A013(current)이 404라 이 ID로 직접 불러야 해요. */
export const TIMETABLE_DRAFT_KEY = 'tm.timetableDraft';
/** 초안 한 개를 ID로 불러요(A014). id가 없으면 부르지 않아요. */
export const useTimetableById = (id: string | null) =>
  // 2-4에서 고친 수업 칸은 확정(A015) 전까지 이 캐시에만 있어요. 2-3이 다시 열릴 때 서버 초안을 새로 받으면
  // 고친 값이 사라지므로(staleTime 0이면 마운트마다 재요청) 초안은 다시 불러오지 않아요(Infinity).
  q(['timetable', 'draft', id], () => api.timetable(id as string), () => db.timetable, id !== null, Infinity);
export const useScheduleEvents = () => q(['schedule-events'], api.scheduleEvents, () => db.scheduleEvents);
export const useConfirmTimetable = () =>
  useAct(
    ({ id, body }: { id: string; body: T.TimetableConfirm }) => api.confirmTimetable(id, body),
    ({ body }) => ((db.timetable.state = 'CONFIRMED'), (db.timetable.version += 1), (db.timetable.events = body.events.map((e, i) => ({ ...e, id: db.timetable.events[i]?.id ?? `c${i}` }))), db.timetable),
    [['timetable']],
  );
export const useAddScheduleEvent = () =>
  useAct((b: T.ScheduleEventInput) => api.addScheduleEvent(b), (b) => {
    const e = { ...b, id: `s${Date.now()}` } as T.ScheduleEvent;
    db.scheduleEvents.push(e);
    return e;
  }, [['schedule-events']]);
/** 시간표 사진 읽기 시작 → 작업 완료까지 기다려요 (A012 + A010) */
// 같은 파일로 읽기 작업이 두 번 만들어지지 않게 진행 중인 요청을 기억해요(개발 모드 StrictMode는 효과를 두 번 실행해요).
const reading = new Map<string, Promise<T.Job>>();
export async function readTimetable(fileId: string, onProgress: (p: number) => void) {
  if (live) {
    let running = reading.get(fileId);
    if (!running) {
      running = api
        .startTimetableRead({ fileId })
        .then((acc) => waitForJob(acc, (j) => onProgress(jobPercent(j))))
        .finally(() => reading.delete(fileId));
      reading.set(fileId, running);
    }
    return running;
  }
  for (let p = 0; p <= 100; p += 4) {
    onProgress(p);
    await wait(120);
  }
  return null;
}

// ── 방 ───────────────────────────────────────────────
export const useRooms = () => q(['rooms'], () => api.rooms().then((p) => p.items), () => db.rooms);
export const useRoom = (roomId: string) => q(['room', roomId], () => api.room(roomId), () => db.rooms.find((r) => r.id === roomId) ?? db.rooms[0]);
export const useMembers = (roomId: string) =>
  q(['members', roomId], () => api.members(roomId).then((list) => ((liveMyMemberId = list.find((m) => m.nickname === liveMyNickname)?.id ?? ''), list)), () => db.members[roomId] ?? db.members.r1);
export const useCreateRoom = () =>
  useAct((b: T.RoomInput) => api.createRoom(b), (b) => {
    const room: T.Room = { ...db.rooms[0], id: `r${Date.now()}`, name: b.name, deadlineAt: b.deadlineAt, progressPercent: 0, phase: 'PLANNING', isDemo: false, nextMeetingId: null, nextMilestoneId: null };
    db.rooms.unshift(room);
    db.members[room.id] = [{ ...db.members.r1[0] }];
    db.roomMeta[room.id] = { memberCount: 1, taskCount: 0, courseName: b.name, goal: '', startedOn: new Date().toISOString().slice(0, 10) };
    return room;
  }, [['rooms']]);
export const useInvite = (roomId: string) =>
  useQuery({ queryKey: ['invite', roomId], queryFn: () => (live ? api.createInvite(roomId) : mock(db.invite)), staleTime: Infinity });
export const useInvitePreview = (token: string) => q(['invite-preview', token], () => api.invitePreview(token), () => db.invitePreview);
export const useJoinRoom = () =>
  useAct((b: T.JoinRoom) => api.joinRoom(b), (b) => {
    // 시연용 데이터에서도 A029 규칙을 따라요: 확정 시간표가 없으면 409, 같은 닉네임이 있으면 409.
    if (db.timetable.state !== 'CONFIRMED') throw new ApiError(409, { code: 'TIMETABLE_REQUIRED', message: '먼저 시간표를 등록해 주세요.' });
    if (db.members.r1.some((m) => m.nickname === b.nickname)) throw new ApiError(409, { code: 'NICKNAME_TAKEN', message: '이 방에 같은 닉네임이 있어요.' });
    return db.rooms[0];
  }, [['rooms']]);
export const useDemoAdvance = (roomId: string) =>
  useAct((days: number) => api.demoAdvance(roomId, { days }), (days) => ({ roomNow: '', triggerCount: days, runIds: [] }) as T.DemoResult, [['messages', roomId], ['tasks', roomId]]);

// ── 과제·계획 ────────────────────────────────────────
export const useAssignment = (roomId: string) => q(['assignment', roomId], () => api.assignment(roomId), () => db.assignment);
export const usePlan = (roomId: string) => q(['plan', roomId], () => api.plan(roomId), () => db.plan);
export async function importAssignment(roomId: string, body: T.AssignmentInput, onProgress: (p: number) => void) {
  if (live) {
    const acc = await api.importAssignment(roomId, body);
    await waitForJob(acc, (j) => onProgress(jobPercent(j)));
    const gen = await api.generatePlan(roomId);
    await waitForJob(gen, (j) => onProgress(jobPercent(j)));
    return;
  }
  for (let p = 0; p <= 100; p += 10) {
    onProgress(p);
    await wait(100);
  }
}
export const useConfirmAssignmentAndPlan = (roomId: string) =>
  useAct(
    async ({ assignment, plan }: { assignment: T.AssignmentConfirm; plan: T.PlanConfirm }) => {
      await api.confirmAssignment(roomId, assignment);
      return api.confirmPlan(roomId, plan);
    },
    ({ assignment }) => {
      db.assignment.state = 'CONFIRMED';
      db.assignment.confirmed = assignment;
      db.assignmentUncertain = [];
      db.plan.state = 'CONFIRMED';
      return db.plan;
    },
    [['assignment', roomId], ['plan', roomId]],
  );

// ── 회의 ─────────────────────────────────────────────
export const useMeetings = (roomId: string) => q(['meetings', roomId], () => api.meetings(roomId).then((p) => p.items), () => db.meetings[roomId] ?? db.meetings.r1);
export const useMeeting = (roomId: string, meetingId: string) =>
  q(['meeting', roomId, meetingId], () => api.meeting(roomId, meetingId), () => (db.meetings[roomId] ?? db.meetings.r1).find((m) => m.id === meetingId) ?? db.meetings.r1[0]);
export const useBusySlots = (roomId: string, from: string, to: string) => q(['busy', roomId, from, to], () => api.busySlots(roomId, from, to), () => [] as T.BusySlot[]);
export const useMeetingVote = (_roomId: string) => q(['meeting-vote', _roomId],
    async () => {
      // 실제 모드에서는 시연용 투표로 대신하지 않고, 없으면 404 오류로 알려요.
      const found = (await api.votes(_roomId)).items.find((v) => v.kind === 'MEETING_TIME');
      if (!found) throw new ApiError(404, { code: 'NOT_FOUND', message: '진행 중인 회의 시간 투표가 없어요.' });
      return found;
    },
    () => db.meetingVote,
  );
export const useCandidates = () => q(['candidates'], async () => [] as T.Candidate[], () => db.candidates);
export const useCastBallot = (roomId: string) =>
  useAct(
    ({ voteId, optionId }: { voteId: string; optionId: string }) => api.castBallot(roomId, voteId, { optionId }),
    ({ voteId, optionId }) => {
      const v = voteId === db.meetingVote.id ? db.meetingVote : db.votes.find((x) => x.id === voteId)!;
      v.options.forEach((o) => {
        if (o.id === v.myOptionId) o.count -= 1;
        if (o.id === optionId) o.count += 1;
      });
      v.myOptionId = optionId;
      return v;
    },
    [['meeting-vote', roomId], ['votes', roomId]],
  );
// A042: 투표로 채택된 시간으로 회의를 확정해요(방장만). 서버는 투표 결과를 기록해 두고 방장 확정을 기다려요.
export const useConfirmMeeting = (roomId: string, meetingId: string) =>
  useAct(
    (b: T.MeetingConfirm) => api.confirmMeeting(roomId, meetingId, b),
    () => db.meetings.r1.find((x) => x.id === meetingId)!,
    [['meeting', roomId, meetingId], ['meetings', roomId], ['room', roomId]],
  );
export const useUpdateAgenda = (roomId: string, meetingId: string) =>
  useAct(
    (b: T.AgendaPatch) => api.updateAgenda(roomId, meetingId, b),
    (b) => {
      const m = db.meetings.r1.find((x) => x.id === meetingId)!;
      m.agendaItems = b.items.map((it, i) => ({ id: it.id ?? `ag${Date.now()}${i}`, text: it.text, sourceKind: m.agendaItems.find((a) => a.id === it.id)?.sourceKind ?? 'MANUAL' }));
      m.version += 1;
      return m;
    },
    [['meeting', roomId, meetingId]],
  );
export const useParticipants = (roomId: string, meetingId: string) => q(['participants', roomId, meetingId], () => api.participants(roomId, meetingId), () => db.participants);
export const useConsent = (roomId: string, meetingId: string) =>
  useAct(() => api.consentRecording(roomId, meetingId), () => {
    const p = db.participants.find((x) => x.memberId === ME_MEMBER_ID)!;
    p.recordingConsented = true;
    return p;
  }, [['participants', roomId, meetingId]]);
export const useCheckIn = (roomId: string, meetingId: string) =>
  useAct(() => api.checkAttendance(roomId, meetingId), () => {
    const p = db.participants.find((x) => x.memberId === ME_MEMBER_ID)!;
    p.arrivedAt ??= new Date().toISOString();
    p.attendanceStatus = 'ON_TIME';
    return p;
  }, [['participants', roomId, meetingId]]);
// 같은 회의의 녹음 정리는 한 번에 하나만 돌려요. 화면이 다시 그려지거나(React StrictMode가 효과를 두 번 실행) 다시 열려도
// 업로드·시작(A048) 요청이 중복되지 않게, 진행 중인 작업을 공유하고 진행률만 각 화면에 전달해요.
// (중복되면 두 번째 요청이 409 INVALID_STATE를 받아 "회의록을 만들지 못했어요"가 잘못 떴어요.)
const recordingRuns = new Map<string, { promise: Promise<void>; listeners: Set<(stage: number, p: number) => void> }>();
export function processRecording(roomId: string, meetingId: string, file: File | null, onProgress: (stage: number, p: number) => void): Promise<void> {
  if (!(live && file)) return runRecording(roomId, meetingId, file, onProgress);
  const key = `${roomId}:${meetingId}`;
  let run = recordingRuns.get(key);
  if (!run) {
    const listeners = new Set<(stage: number, p: number) => void>();
    const promise = runRecording(roomId, meetingId, file, (st, pc) => listeners.forEach((fn) => fn(st, pc))).finally(() => recordingRuns.delete(key));
    run = { promise, listeners };
    recordingRuns.set(key, run);
  }
  run.listeners.add(onProgress);
  return run.promise;
}
async function runRecording(roomId: string, meetingId: string, file: File | null, onProgress: (stage: number, p: number) => void) {
  if (live && file) {
    const f = await api.uploadFile(file, 'RECORDING', roomId);
    onProgress(1, 100);
    const acc = await api.startRecordingProcess(roomId, meetingId, { fileId: f.id });
    await waitForJob(acc, (j) => onProgress(j.stage === 'EXTRACTING' || j.stage === 'ASSIGNING' ? 3 : 2, jobPercent(j)));
    return;
  }
  for (let stage = 0; stage < 4; stage++) {
    for (let p = 0; p <= 100; p += 20) {
      onProgress(stage, p);
      await wait(90);
    }
  }
}
export const useMinutes = (roomId: string, meetingId: string) => q(['minutes', roomId, meetingId], () => api.minutes(roomId, meetingId), () => db.minutes);
export const useMapSpeaker = (roomId: string, meetingId: string) =>
  useAct(
    ({ speakerId, memberId }: { speakerId: string; memberId: string | null }) => api.mapSpeaker(roomId, meetingId, speakerId, { memberId }),
    ({ speakerId, memberId }) => {
      const s = db.minutes.speakers.find((x) => x.id === speakerId)!;
      s.memberId = memberId;
      s.mappingSource = 'MANUAL';
      return s;
    },
    [['minutes', roomId, meetingId]],
  );
// 악마의 변호인(A054)은 P2라 아직 서버에 없어요(404). 오류가 아니라 "카드 없음"으로 보고 빈 목록을 돌려줘요.
export const useDevilCards = (roomId: string, meetingId: string) =>
  q(['devil', roomId, meetingId], () => api.devilCards(roomId, meetingId).catch((e) => { if (e instanceof ApiError && e.status === 404) return [] as typeof db.devilCards; throw e; }), () => db.devilCards);
export const useRespondDevil = (roomId: string, meetingId: string) =>
  useAct(
    ({ cardId, action }: { cardId: string; action: T.DevilAction['action'] }) => api.respondDevilCard(roomId, meetingId, cardId, { action }),
    ({ cardId, action }) => {
      const c = db.devilCards.find((x) => x.id === cardId)!;
      c.status = action === 'DISMISS' ? 'DISMISSED' : 'ADDED_TO_AGENDA';
      return c;
    },
    [['devil', roomId, meetingId]],
  );
export const useConfirmMinutes = (roomId: string, meetingId: string) =>
  useAct((b: T.MinutesConfirm) => api.confirmMinutes(roomId, meetingId, b), () => ((db.minutes.state = 'CONFIRMED'), db.minutes), [['minutes', roomId, meetingId]]);

// ── 할 일 ────────────────────────────────────────────
export const useTasks = (roomId: string, enabled = true) => q(['tasks', roomId], () => api.tasks(roomId).then((p) => p.items), () => db.tasks[roomId] ?? db.tasks.r1, enabled);
export const useTask = (roomId: string, taskId: string) =>
  q(['task', roomId, taskId], () => api.task(roomId, taskId), () => (db.tasks[roomId] ?? db.tasks.r1).find((t) => t.id === taskId) ?? db.tasks.r1[0]);
export const useTaskEvents = (roomId: string, taskId: string) => q(['task-events', roomId, taskId], () => api.taskEvents(roomId, taskId).then((p) => p.items), () => db.taskEvents[taskId] ?? []);
/** 7-2 근거 기록: 리포트에 담긴 할 일의 제목. 실제 API에서는 방의 할 일 목록(A060)에서 찾아요. */
export const useTaskTitle = (roomId: string, taskId: string) => {
  const tasks = useTasks(roomId);
  if (!live) return db.reportTaskTitles[taskId] ?? db.tasks.r1.find((t) => t.id === taskId)?.title ?? '';
  return tasks.data?.find((t) => t.id === taskId)?.title ?? '';
};
/** 7-2 근거 기록: 할 일 변경 근거(A065). 시연용 데이터에서는 리포트 할 일에 맞춰 만들어요. */
export const useEvidenceEvents = (roomId: string, taskId: string, enabled: boolean) =>
  q(['task-events', roomId, taskId], () => api.taskEvents(roomId, taskId).then((p) => p.items), () => db.taskEvents[taskId] ?? mockEvidenceEvents(taskId), enabled);
/** 5-5 발언별 전체 기록(A052). 커서로 이어서 불러와요. */
export const useUtterances = (roomId: string, meetingId: string, enabled: boolean) =>
  useInfiniteQuery({
    queryKey: ['utterances', roomId, meetingId],
    enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => (live ? api.utterances(roomId, meetingId, pageParam) : mock(db.utterances)),
    getNextPageParam: (last: T.UtterancePage) => last.nextCursor ?? undefined,
  });
export const useOffers = (roomId: string, taskId: string) => q(['offers', roomId, taskId], () => api.offers(roomId, taskId), () => db.offers[taskId] ?? []);
export const useRespondOffer = (roomId: string) =>
  useAct(
    ({ taskId, offerId, decision }: { taskId: string; offerId: string; decision: T.OfferResponse['decision'] }) => api.respondOffer(roomId, taskId, offerId, { decision }),
    ({ taskId, offerId, decision }) => {
      const o = db.offers[taskId].find((x) => x.id === offerId)!;
      o.status = decision === 'ACCEPT' ? 'ACCEPTED' : 'REJECTED';
      if (decision === 'ACCEPT') {
        const t = db.tasks.r1.find((x) => x.id === taskId);
        if (t) t.assigneeMemberId = o.memberId;
      }
      return o;
    },
    [['offers'], ['tasks', roomId]],
  );
export const useCheckStep = (roomId: string, taskId: string) =>
  useAct(
    ({ stepId, completed, version }: { stepId: string; completed: boolean; version: number }) => api.checkStep(roomId, taskId, stepId, { completed, version }),
    ({ stepId, completed }) => {
      const t = db.tasks.r1.find((x) => x.id === taskId)!;
      const s = t.steps.find((x) => x.id === stepId)!;
      s.completedAt = completed ? new Date().toISOString() : null;
      s.completedByMemberId = completed ? ME_MEMBER_ID : null;
      const done = t.steps.filter((x) => x.completedAt).length;
      t.progressPercent = Math.round((done / t.steps.length) * 100);
      t.status = done === t.steps.length ? 'DONE' : done > 0 ? 'IN_PROGRESS' : 'TODO';
      if (t.status === 'DONE') t.overdue = false;
      t.version += 1;
      return t;
    },
    [['task', roomId, taskId], ['tasks', roomId]],
  );
export const useSetSteps = (roomId: string, taskId: string) =>
  useAct(
    (b: T.StepTexts) => api.setSteps(roomId, taskId, b),
    (b) => {
      const t = db.tasks.r1.find((x) => x.id === taskId)!;
      t.steps = b.steps.map((s, i) => t.steps.find((x) => x.id === s.id) ?? { id: `${taskId}-n${Date.now()}${i}`, text: s.text, position: i + 1, completedAt: null, completedByMemberId: null });
      t.version += 1;
      return t;
    },
    [['task', roomId, taskId], ['tasks', roomId]],
  );
export async function suggestSteps(roomId: string, title: string): Promise<string[]> {
  if (live) return (await api.suggestSteps(roomId, { title })).stepTexts;
  await wait(500);
  if (title.includes('발표')) return ['문제 정의·시나리오 슬라이드', '데모 흐름 캡처', '기술 구성도', '팀원 검토 받기'];
  return ['자료 모으기', '초안 만들기', '팀원 검토 받기'];
}
export const useAddTask = (roomId: string) =>
  useAct((b: T.TaskInput) => api.addTask(roomId, b), (b) => {
    const id = `t${Date.now()}`;
    const t: T.Task = {
      id,
      roomId,
      title: b.title,
      description: b.description ?? null,
      dueAt: b.dueAt,
      status: 'TODO',
      overdue: false,
      version: 1,
      assigneeMemberId: null,
      progressPercent: 0,
      steps: b.stepTexts.map((text, i) => ({ id: `${id}-s${i + 1}`, text, position: i + 1, completedAt: null, completedByMemberId: null })),
      rubricItemIds: b.rubricItemIds ?? [],
      milestoneId: null,
      estimatedMinutes: b.estimatedMinutes,
      requiredSkills: b.requiredSkills,
    };
    db.tasks.r1.unshift(t);
    db.taskOrigin[id] = '직접 추가';
    return t;
  }, [['tasks', roomId]]);

// ── 투표·대화 ────────────────────────────────────────
export const useVotes = (roomId: string) => q(['votes', roomId], () => api.votes(roomId).then((p) => p.items), () => db.votes);
export const useMessages = (roomId: string) => q(['messages', roomId], () => api.messages(roomId).then((p) => p.items), () => db.messages);
export const useSendMessage = (roomId: string) =>
  useAct((b: T.MessageInput) => api.sendMessage(roomId, b), (b) => {
    const m: T.Message = { ...db.messages[1], id: `ms${Date.now()}`, sequence: String(Date.now()), kind: 'REPLY', body: b.text, senderKind: 'MEMBER', senderMemberId: ME_MEMBER_ID, createdAt: new Date().toISOString(), voteId: null, traceAvailable: false };
    db.messages.push(m);
    return m;
  }, [['messages', roomId]]);
export const useTrace = (roomId: string, messageId: string | null) =>
  q(['trace', roomId, messageId], () => api.trace(roomId, messageId!), () => db.traces[messageId ?? ''] ?? db.traces.ms4, messageId !== null);
export const usePrivateMessages = (roomId: string) => q(['private', roomId], () => api.privateMessages(roomId).then((p) => p.items), () => db.privateMessages);
export const useSendPrivate = (roomId: string) =>
  useAct((b: T.MessageInput) => api.sendPrivateMessage(roomId, b), (b) => {
    const m: T.Message = { ...db.privateMessages[0], id: `pm${Date.now()}`, body: b.text, createdAt: new Date().toISOString() };
    db.privateMessages.push(m);
    return m;
  }, [['private', roomId]]);
export const useApproval = (roomId: string, approvalId: string | null) =>
  q(['approval', roomId, approvalId], () => api.approval(roomId, approvalId!), () => db.approval, approvalId !== null);
export const useRespondApproval = (roomId: string) =>
  useAct(
    ({ approval, decision }: { approval: T.Approval; decision: T.ApprovalResponse['decision'] }) =>
      api.respondApproval(roomId, approval.id, { proposalVersion: approval.proposalVersion, contentHash: approval.contentHash, decision }),
    ({ decision }) => ((db.approval.status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED'), db.approval),
    [['approval', roomId]],
  );

// ── 점검·리포트 ──────────────────────────────────────
// 제출 전 점검(A080, P1)은 점검을 한 번도 안 돌린 방이면 404예요. 오류가 아니라 "아직 결과 없음"이라서 null로 바꿔
// 방 홈의 점검 카드만 숨기고, 콘솔·네트워크에 실패 요청처럼 남지 않게 해요. 다른 상태 코드는 그대로 오류로 둬요.
export const useReadiness = (roomId: string) =>
  q<T.Readiness | null>(['readiness', roomId], () => api.readiness(roomId).catch((e) => { if (e instanceof ApiError && e.status === 404) return null; throw e; }), () => db.readiness);
export const useReport = (roomId: string, reportId: string) => q(['report', roomId, reportId], () => api.report(roomId, reportId), () => db.report);
export const useSaveExplanation = (roomId: string, reportId: string) =>
  useAct(
    ({ contentHash, explanation }: T.ReportExplanation) => api.saveMyExplanation(roomId, reportId, { contentHash, explanation }),
    ({ explanation }) => ((db.report.members.find((m) => m.memberId === ME_MEMBER_ID)!.explanation = explanation), db.report),
    [['report', roomId, reportId]],
  );
export const useConfirmReport = (roomId: string, reportId: string) =>
  useAct(
    (contentHash: string) => api.confirmMyReport(roomId, reportId, { contentHash }),
    () => ((db.report.members.find((m) => m.memberId === ME_MEMBER_ID)!.confirmed = true), db.report),
    [['report', roomId, reportId]],
  );

const LIVE_AGENDA_LABEL: Record<string, string> = { DEFERRED_DECISION: '지난 회의 보류 안건', BLOCKED_TASK: '막힌 작업', MILESTONE: '다가오는 마일스톤', MANUAL: '직접 추가' };

/** 시연용 데이터에만 있는 값 (API v0.3 외부 API에 없음). 실제 서버에서는 비어 있어요. */
export const extras = {
  roomMeta: (roomId: string) => (live ? undefined : db.roomMeta[roomId]),
  fullName: (memberId: string, fallback: string) => (live ? fallback : db.memberFullName[memberId] ?? fallback),
  scheduleShared: (memberId: string) => (live ? undefined : db.scheduleShared[memberId]),
  lowConfidence: () => (live ? {} : db.timetableLowConfidence),
  assignmentUncertain: () => (live ? [] : db.assignmentUncertain),
  // '막힌 작업 · 민영'처럼 시연용 이름이 섞인 라벨은 실제 모드에서 쓰지 않고 종류만 보여줘요.
  agendaSourceLabel: (kind: string) => (live ? LIVE_AGENDA_LABEL[kind] ?? '' : db.agendaSourceLabel[kind] ?? '직접 추가'),
  conflictNote: (id: string | null) => (id && !live ? db.conflictNote[id] : id ? '이전 결정을 바꿨어요' : undefined),
  freeGrid: () => (live ? { hours: db.freeGrid.hours, counts: db.freeGrid.counts.map((row) => row.map(() => 0)) } : db.freeGrid),
  meetingVoters: (optionId: string) => (live ? [] : db.meetingVoters[optionId] ?? []),
  taskOrigin: (taskId: string) => (live ? undefined : db.taskOrigin[taskId]),
  aiStep: (stepId: string) => !live && db.aiSuggestedSteps.has(stepId),
  workload: () => (live ? [] : db.workload),
  ruleNote: () => (live ? undefined : db.ruleNote),
  readinessRemaining: (taskId: string) => (live ? undefined : db.readinessRemaining[taskId]),
  lateArrivals: (memberId: string) => (live ? undefined : db.lateArrivals[memberId]),
  firstLogin: () => !live && db.firstLogin,
  kakaoNickname: () => (live ? '' : db.kakaoNickname),
};
