// 화면이 쓰는 데이터 훅. VITE_API_BASE_URL이 있으면 실제 API(A001~A089)를, 없으면 시연용 데이터(mocks/db.ts)를 써요.
// 화면 코드는 어느 쪽인지 몰라도 돼요.
<<<<<<< HEAD
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
=======
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
function q<V>(key: QueryKey, liveFn: () => Promise<V>, mockValue: V | (() => V), enabled = true, refetchInterval?: number) {
  return useQuery({ queryKey: key, queryFn: () => (live ? liveFn() : mock(mockValue)), enabled, refetchInterval: live ? refetchInterval : undefined });
}
/**
 * 변경 요청. 성공하면 onData로 응답을 캐시에 바로 넣고(새로고침 없이 바로 보이게),
 * invalidate 목록을 다시 불러온 뒤에 mutateAsync가 끝나요.
 */
function useAct<I, O>(
  liveFn: (input: I) => Promise<O>,
  mockFn: (input: I) => O,
  invalidate: QueryKey[],
  onData?: (qc: QueryClient, data: O, input: I) => void,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: I) => (live ? liveFn(input) : (await wait(), structuredClone(mockFn(input)))),
    onSuccess: async (data, input) => {
      if (data && onData) onData(qc, data, input);
      await Promise.all(invalidate.map((k) => qc.invalidateQueries({ queryKey: k })));
    },
  });
}

/** 다른 팀원이 바꾼 할 일도 새로고침 없이 보이도록, 실제 서버에서는 할 일을 15초마다 다시 불러와요. */
const TASK_POLL_MS = 15_000;
// 에이전트 답장은 서버에서 따로 만들어져서, 대화창은 더 자주 다시 받아요.
const CHAT_POLL_MS = 5_000;

/** 서버가 돌려준 할 일을 상세·목록 캐시에 바로 반영해요. */
function putTask(qc: QueryClient, roomId: string, t: T.Task) {
  if (!t || !t.id) return;
  qc.setQueryData<T.Task>(['task', roomId, t.id], t);
  qc.setQueryData<T.Task[]>(['tasks', roomId], (list) => {
    if (!list) return list;
    const i = list.findIndex((x) => x.id === t.id);
    if (i < 0) return [t, ...list];
    const next = list.slice();
    next[i] = t;
    return next;
  });
}
/** 할 일이 바뀌면 같이 달라지는 화면들(목록·상세·기록·방 진행률·점검)을 다시 불러와요. */
const taskKeys = (roomId: string): QueryKey[] => [['tasks', roomId], ['task', roomId], ['task-events', roomId], ['room', roomId], ['readiness', roomId]];

=======
function q<V>(key: QueryKey, liveFn: () => Promise<V>, mockValue: V | (() => V), enabled = true) {
  return useQuery({
    queryKey: key,
    queryFn: () => (live ? liveFn() : mock(mockValue)),
    enabled,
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

>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
/** Job에는 진행률이 없어서 상태로 대략 보여줘요 */
function jobPercent(j: T.Job) {
  return j.status === 'SUCCEEDED' ? 100 : j.status === 'RUNNING' ? 60 : 15;
}

<<<<<<< HEAD
// ── 이 방에서 나는 누구인가 ──────────────────────────
// 백엔드의 멤버 목록(A024)·방(A022) 응답에는 "나"를 알려 주는 값이 없어요.
// 그래서 방을 만들거나 들어갈 때 쓴 닉네임을 기억해 두고(방 안에서 닉네임은 겹치지 않아요),
// 멤버 목록을 받을 때 그 닉네임으로 내 멤버 ID를 찾아요. 녹음 동의·출석 응답(/participants/me)이 오면 그 값을 써요.
const ROOM_NICK_KEY = 'tm.roomNicknames';
const myIdByRoom: Record<string, string> = {};
let profileNickname = '';
let lastRoomId = '';
function roomNicknames(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(ROOM_NICK_KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}
function rememberRoomNickname(roomId: string, nickname: string) {
  localStorage.setItem(ROOM_NICK_KEY, JSON.stringify({ ...roomNicknames(), [roomId]: nickname }));
}
function findMe(roomId: string, members: T.Member[]) {
  const nick = roomNicknames()[roomId] ?? profileNickname;
  const me = members.find((m) => m.nickname === nick && m.status !== 'LEFT');
  if (me) myIdByRoom[roomId] = me.id;
  lastRoomId = roomId;
  return members;
}

/** 지금 로그인한 사람의 이 방 멤버 ID. 시연용 데이터에서는 민영이에요. 실제 서버에서는 멤버 목록을 받은 뒤에 알 수 있어요. */
export const myMemberId = (roomId?: string) => (live ? myIdByRoom[roomId ?? lastRoomId] ?? '' : ME_MEMBER_ID);
export const isMock = USE_MOCK;

// ── 사용자 ───────────────────────────────────────────
export const useMe = () => q(['me'], () => api.me().then((p) => ((profileNickname = p.nickname), p)), () => db.profile);
/**
 * 1-2 프로필 저장(A007). 백엔드에 아직 없어서, 실제 서버에서는 이 기기 화면에만 반영하고 다음 단계로 넘어가요.
 * (방 닉네임은 방에 들어갈 때 따로 정하므로 흐름은 막히지 않아요.)
 */
export const useUpdateMe = () => {
  const qc = useQueryClient();
  return useAct(
    (b: T.ProfilePatch) =>
      api.updateMe(b).catch((e: unknown) => {
        if (e instanceof ApiError && e.code === 'NOT_IN_BACKEND') {
          const cur = qc.getQueryData<T.Profile>(['me']);
          return { ...(cur ?? { id: '', nickname: '', skills: [], notificationEnabled: false }), ...b } as T.Profile;
        }
        throw e;
      }),
    (b) => (Object.assign(db.profile, b), (db.firstLogin = false), db.profile),
    [],
    (c, p) => c.setQueryData(['me'], p),
  );
};
/** 백엔드에 아직 없는 목록은 오류 대신 빈 목록으로 보여줘요. */
const emptyIfMissing = <V,>(fn: () => Promise<V[]>) => () =>
  fn().catch((e: unknown) => {
    if (e instanceof ApiError && e.code === 'NOT_IN_BACKEND') return [] as V[];
    throw e;
  });

// ── 시간표 ───────────────────────────────────────────
export const useTimetable = () => q(['timetable'], api.currentTimetable, () => db.timetable);
/**
 * 2-3 확인 화면용 시간표. 백엔드의 current(A013)는 확정된 시간표만 돌려줘요.
 * 방금 읽은 초안은 작업 결과(resourceId)로 A014에서 가져와야 해요.
 */
export const TIMETABLE_DRAFT_KEY = 'tm.timetableDraft';
export const useTimetableDraftQuery = () => {
  const draftId = live ? sessionStorage.getItem(TIMETABLE_DRAFT_KEY) : null;
  return q(['timetable-draft', draftId ?? 'current'], () => (draftId ? api.timetable(draftId) : api.currentTimetable()), () => db.timetable);
};
export const useScheduleEvents = () => q(['schedule-events'], emptyIfMissing(api.scheduleEvents), () => db.scheduleEvents);
=======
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
  q(['timetable', 'draft', id], () => api.timetable(id as string), () => db.timetable, id !== null);
export const useScheduleEvents = () => q(['schedule-events'], api.scheduleEvents, () => db.scheduleEvents);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
export const useConfirmTimetable = () =>
  useAct(
    ({ id, body }: { id: string; body: T.TimetableConfirm }) => api.confirmTimetable(id, body),
    ({ body }) => ((db.timetable.state = 'CONFIRMED'), (db.timetable.version += 1), (db.timetable.events = body.events.map((e, i) => ({ ...e, id: db.timetable.events[i]?.id ?? `c${i}` }))), db.timetable),
<<<<<<< HEAD
    [['timetable'], ['timetable-draft']],
    (c, t) => {
      sessionStorage.removeItem(TIMETABLE_DRAFT_KEY);
      c.setQueryData(['timetable'], t);
    },
=======
    [['timetable']],
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  );
export const useAddScheduleEvent = () =>
  useAct((b: T.ScheduleEventInput) => api.addScheduleEvent(b), (b) => {
    const e = { ...b, id: `s${Date.now()}` } as T.ScheduleEvent;
    db.scheduleEvents.push(e);
    return e;
  }, [['schedule-events']]);
/** 시간표 사진 읽기 시작 → 작업 완료까지 기다려요 (A012 + A010) */
<<<<<<< HEAD
export async function readTimetable(fileId: string, onProgress: (p: number) => void) {
  if (live) {
    const acc = await api.startTimetableRead({ fileId });
    const job = await waitForJob(acc, (j) => onProgress(jobPercent(j)));
    if (job.status === 'SUCCEEDED' && job.resourceId) sessionStorage.setItem(TIMETABLE_DRAFT_KEY, job.resourceId);
    return job;
=======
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
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
export const useMembers = (roomId: string, enabled = true) =>
  q(['members', roomId], () => api.members(roomId).then((list) => findMe(roomId, list)), () => db.members[roomId] ?? db.members.r1, enabled);
=======
export const useMembers = (roomId: string) =>
  q(['members', roomId], () => api.members(roomId).then((list) => ((liveMyMemberId = list.find((m) => m.nickname === liveMyNickname)?.id ?? ''), list)), () => db.members[roomId] ?? db.members.r1);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
export const useCreateRoom = () =>
  useAct((b: T.RoomInput) => api.createRoom(b), (b) => {
    const room: T.Room = { ...db.rooms[0], id: `r${Date.now()}`, name: b.name, deadlineAt: b.deadlineAt, progressPercent: 0, phase: 'PLAN', isDemo: false, nextMeetingId: null, nextMilestoneId: null };
    db.rooms.unshift(room);
    db.members[room.id] = [{ ...db.members.r1[0] }];
    db.roomMeta[room.id] = { memberCount: 1, taskCount: 0, courseName: b.name, goal: '', startedOn: new Date().toISOString().slice(0, 10) };
    return room;
<<<<<<< HEAD
  }, [['rooms']], (_c, room, b) => b.nickname && rememberRoomNickname(room.id, b.nickname));
=======
  }, [['rooms']]);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
export const useInvite = (roomId: string) =>
  useQuery({ queryKey: ['invite', roomId], queryFn: () => (live ? api.createInvite(roomId) : mock(db.invite)), staleTime: Infinity });
export const useInvitePreview = (token: string) => q(['invite-preview', token], () => api.invitePreview(token), () => db.invitePreview);
export const useJoinRoom = () =>
  useAct((b: T.JoinRoom) => api.joinRoom(b), (b) => {
    // 시연용 데이터에서도 A029 규칙을 따라요: 확정 시간표가 없으면 409, 같은 닉네임이 있으면 409.
    if (db.timetable.state !== 'CONFIRMED') throw new ApiError(409, { code: 'TIMETABLE_REQUIRED', message: '먼저 시간표를 등록해 주세요.' });
    if (db.members.r1.some((m) => m.nickname === b.nickname)) throw new ApiError(409, { code: 'NICKNAME_TAKEN', message: '이 방에 같은 닉네임이 있어요.' });
    return db.rooms[0];
<<<<<<< HEAD
  }, [['rooms']], (_c, room, b) => room?.id && rememberRoomNickname(room.id, b.nickname));
export const useDemoAdvance = (roomId: string) =>
  useAct((days: number) => api.demoAdvance(roomId, { days }), (days) => ({ roomNow: '', triggerCount: days, runIds: [] }) as T.DemoResult, [['messages', roomId], ...taskKeys(roomId)]);
=======
  }, [['rooms']]);
export const useDemoAdvance = (roomId: string) =>
  useAct((days: number) => api.demoAdvance(roomId, { days }), (days) => ({ roomNow: '', triggerCount: days, runIds: [] }) as T.DemoResult, [['messages', roomId], ['tasks', roomId]]);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f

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
<<<<<<< HEAD
  q(['meeting', roomId, meetingId], () => api.meeting(roomId, meetingId), () => (db.meetings[roomId] ?? db.meetings.r1).find((m) => m.id === meetingId) ?? db.meetings.r1[0], true, TASK_POLL_MS);
export const useBusySlots = (roomId: string, from: string, to: string) => q(['busy', roomId, from, to], () => api.busySlots(roomId, from, to), () => [] as T.BusySlot[]);
// 4-1에서 회의를 만들 때 받은 후보(A040)와 투표 ID(A041)를 회의별로 기억해요.
// 백엔드에는 후보 목록을 다시 받는 API가 없고, 투표 응답에도 회의 ID가 없어서예요.
const candKey = (meetingId: string) => `tm.cands.${meetingId}`;
const voteKey = (meetingId: string) => `tm.vote.${meetingId}`;
export function rememberMeetingVote(meetingId: string, cands: T.Candidate[], voteId: string) {
  sessionStorage.setItem(candKey(meetingId), JSON.stringify(cands));
  sessionStorage.setItem(voteKey(meetingId), voteId);
}
export const useMeetingVote = (roomId: string, meetingId: string) =>
  q(
    ['meeting-vote', roomId, meetingId],
    async () => {
      const voteId = sessionStorage.getItem(voteKey(meetingId));
      if (voteId) return api.vote(roomId, voteId);
      // 다른 기기에서 열었으면 열려 있는 회의 시간 투표 중 가장 최근 것을 보여줘요.
      const all = (await api.votes(roomId)).items.filter((v) => v.kind === 'MEETING_TIME');
      const v = all.find((x) => x.status === 'OPEN') ?? all[0];
      if (!v) throw new ApiError(404, { code: 'RESOURCE_NOT_FOUND', message: '열려 있는 회의 시간 투표가 없어요.' });
      return v;
    },
    () => db.meetingVote,
    true,
    TASK_POLL_MS,
  );
export const useCandidates = (meetingId: string) =>
  q(['candidates', meetingId], async () => JSON.parse(sessionStorage.getItem(candKey(meetingId)) ?? '[]') as T.Candidate[], () => db.candidates);
export const useResolveVote = (roomId: string) =>
  useAct(
    ({ voteId, optionId }: { voteId: string; optionId: string }) => api.resolveVote(roomId, voteId, { optionId }),
    ({ voteId }) => db.votes.find((x) => x.id === voteId) ?? db.meetingVote,
    [['meeting-vote', roomId], ['votes', roomId], ['meeting', roomId], ['meetings', roomId]],
  );
export const useConfirmMeeting = (roomId: string, meetingId: string) =>
  useAct(
    (b: T.MeetingConfirm) => api.confirmMeeting(roomId, meetingId, b),
    (b) => {
      const m = (db.meetings[roomId] ?? db.meetings.r1).find((x) => x.id === meetingId) ?? db.meetings.r1[0];
      m.status = 'SCHEDULED';
      m.location = b.location ?? null;
      return m;
    },
    [['meeting', roomId, meetingId], ['meetings', roomId], ['room', roomId]],
  );
=======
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
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
    [['meeting-vote', roomId], ['votes', roomId], ['meeting', roomId]],
=======
    [['meeting-vote', roomId], ['votes', roomId]],
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
export const useParticipants = (roomId: string, meetingId: string) => q(['participants', roomId, meetingId], () => api.participants(roomId, meetingId), () => db.participants, true, TASK_POLL_MS);
=======
export const useParticipants = (roomId: string, meetingId: string) => q(['participants', roomId, meetingId], () => api.participants(roomId, meetingId), () => db.participants);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
export const useConsent = (roomId: string, meetingId: string) =>
  useAct(() => api.consentRecording(roomId, meetingId), () => {
    const p = db.participants.find((x) => x.memberId === ME_MEMBER_ID)!;
    p.recordingConsented = true;
    return p;
<<<<<<< HEAD
  }, [['participants', roomId, meetingId]], (_c, p) => p.memberId && (myIdByRoom[roomId] = p.memberId));
=======
  }, [['participants', roomId, meetingId]]);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
export const useCheckIn = (roomId: string, meetingId: string) =>
  useAct(() => api.checkAttendance(roomId, meetingId), () => {
    const p = db.participants.find((x) => x.memberId === ME_MEMBER_ID)!;
    p.arrivedAt ??= new Date().toISOString();
    p.attendanceStatus = 'ON_TIME';
    return p;
  }, [['participants', roomId, meetingId]]);
export async function processRecording(roomId: string, meetingId: string, file: File | null, onProgress: (stage: number, p: number) => void) {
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
<<<<<<< HEAD
export const useMinutes = (roomId: string, meetingId: string) => q(['minutes', roomId, meetingId], () => api.minutes(roomId, meetingId), () => db.minutes, true, TASK_POLL_MS);
=======
export const useMinutes = (roomId: string, meetingId: string) => q(['minutes', roomId, meetingId], () => api.minutes(roomId, meetingId), () => db.minutes);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
export const useDevilCards = (roomId: string, meetingId: string) => q(['devil', roomId, meetingId], emptyIfMissing(() => api.devilCards(roomId, meetingId)), () => db.devilCards);
=======
export const useDevilCards = (roomId: string, meetingId: string) => q(['devil', roomId, meetingId], () => api.devilCards(roomId, meetingId), () => db.devilCards);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
  useAct((b: T.MinutesConfirm) => api.confirmMinutes(roomId, meetingId, b), () => ((db.minutes.state = 'CONFIRMED'), db.minutes), [['minutes', roomId, meetingId], ...taskKeys(roomId)]);

// ── 할 일 ────────────────────────────────────────────
export const useTasks = (roomId: string, enabled = true) =>
  q(['tasks', roomId], () => allTasks(roomId), () => db.tasks[roomId] ?? db.tasks.r1, enabled, TASK_POLL_MS);
/** A056은 페이지로 나눠 줘요. 다음 페이지가 있으면 끝까지 받아요(새로 만든 할 일이 뒤 페이지에 있어도 보이게). */
async function allTasks(roomId: string) {
  const items: T.Task[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 20; i++) {
    const page = await api.tasks(roomId, cursor);
    items.push(...page.items);
    if (!page.nextCursor) break;
    cursor = page.nextCursor;
  }
  return items;
}
export const useTask = (roomId: string, taskId: string) =>
  q(['task', roomId, taskId], () => api.task(roomId, taskId), () => (db.tasks[roomId] ?? db.tasks.r1).find((t) => t.id === taskId) ?? db.tasks.r1[0], true, TASK_POLL_MS);
=======
  useAct((b: T.MinutesConfirm) => api.confirmMinutes(roomId, meetingId, b), () => ((db.minutes.state = 'CONFIRMED'), db.minutes), [['minutes', roomId, meetingId]]);

// ── 할 일 ────────────────────────────────────────────
export const useTasks = (roomId: string, enabled = true) => q(['tasks', roomId], () => api.tasks(roomId).then((p) => p.items), () => db.tasks[roomId] ?? db.tasks.r1, enabled);
export const useTask = (roomId: string, taskId: string) =>
  q(['task', roomId, taskId], () => api.task(roomId, taskId), () => (db.tasks[roomId] ?? db.tasks.r1).find((t) => t.id === taskId) ?? db.tasks.r1[0]);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
export const useOffers = (roomId: string, taskId: string) => q(['offers', roomId, taskId], () => api.offers(roomId, taskId), () => db.offers[taskId] ?? [], true, TASK_POLL_MS);
=======
export const useOffers = (roomId: string, taskId: string) => q(['offers', roomId, taskId], () => api.offers(roomId, taskId), () => db.offers[taskId] ?? []);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
    [['offers'], ...taskKeys(roomId)],
=======
    [['offers'], ['tasks', roomId]],
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
    taskKeys(roomId),
    (qc, t) => putTask(qc, roomId, t),
=======
    [['task', roomId, taskId], ['tasks', roomId]],
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
    taskKeys(roomId),
    (qc, t) => putTask(qc, roomId, t),
=======
    [['task', roomId, taskId], ['tasks', roomId]],
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
  }, taskKeys(roomId), (qc, t) => putTask(qc, roomId, t));

// ── 투표·대화 ────────────────────────────────────────
export const useVotes = (roomId: string) => q(['votes', roomId], () => api.votes(roomId).then((p) => p.items), () => db.votes, true, TASK_POLL_MS);
// 백엔드는 대화를 최신순으로 줘요(A070·A072). 화면은 위에서 아래로 오래된 순이라 순서를 바꿔요.
const oldestFirst = (items: T.Message[]) =>
  items.slice().sort((x, y) => (BigInt(x.sequence) < BigInt(y.sequence) ? -1 : BigInt(x.sequence) > BigInt(y.sequence) ? 1 : 0));
export const useMessages = (roomId: string) => q(['messages', roomId], () => api.messages(roomId).then((p) => oldestFirst(p.items)), () => db.messages, true, CHAT_POLL_MS);
=======
  }, [['tasks', roomId]]);

// ── 투표·대화 ────────────────────────────────────────
export const useVotes = (roomId: string) => q(['votes', roomId], () => api.votes(roomId).then((p) => p.items), () => db.votes);
export const useMessages = (roomId: string) => q(['messages', roomId], () => api.messages(roomId).then((p) => p.items), () => db.messages);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
export const useSendMessage = (roomId: string) =>
  useAct((b: T.MessageInput) => api.sendMessage(roomId, b), (b) => {
    const m: T.Message = { ...db.messages[1], id: `ms${Date.now()}`, sequence: String(Date.now()), kind: 'REPLY', body: b.text, senderKind: 'MEMBER', senderMemberId: ME_MEMBER_ID, createdAt: new Date().toISOString(), voteId: null, traceAvailable: false };
    db.messages.push(m);
    return m;
  }, [['messages', roomId]]);
export const useTrace = (roomId: string, messageId: string | null) =>
  q(['trace', roomId, messageId], () => api.trace(roomId, messageId!), () => db.traces[messageId ?? ''] ?? db.traces.ms4, messageId !== null);
<<<<<<< HEAD
export const usePrivateMessages = (roomId: string) => q(['private', roomId], () => api.privateMessages(roomId).then((p) => oldestFirst(p.items)), () => db.privateMessages, true, CHAT_POLL_MS);
=======
export const usePrivateMessages = (roomId: string) => q(['private', roomId], () => api.privateMessages(roomId).then((p) => p.items), () => db.privateMessages);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
    [['approval', roomId], ['messages', roomId], ['private', roomId], ...taskKeys(roomId)],
=======
    [['approval', roomId]],
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  );

// ── 점검·리포트 ──────────────────────────────────────
export const useReadiness = (roomId: string) => q(['readiness', roomId], () => api.readiness(roomId), () => db.readiness);
<<<<<<< HEAD
export const useReport = (roomId: string, reportId: string) => q(['report', roomId, reportId], () => api.report(roomId, reportId), () => db.report, true, TASK_POLL_MS);
// A081은 Report를 바로 돌려줘요(작업 ID 아님). 백엔드에 점검(A079)이 없어서 7-1에서 바로 만들어요.
export const useCreateReport = (roomId: string) =>
  useAct((b: T.ReportInput) => api.createReport(roomId, b), () => db.report, [['report', roomId]]);
=======
export const useReport = (roomId: string, reportId: string) => q(['report', roomId, reportId], () => api.report(roomId, reportId), () => db.report);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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

<<<<<<< HEAD
=======
const LIVE_AGENDA_LABEL: Record<string, string> = { DEFERRED_DECISION: '지난 회의 보류 안건', BLOCKED_TASK: '막힌 작업', MILESTONE: '다가오는 마일스톤', MANUAL: '직접 추가' };

>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
/** 시연용 데이터에만 있는 값 (API v0.3 외부 API에 없음). 실제 서버에서는 비어 있어요. */
export const extras = {
  roomMeta: (roomId: string) => (live ? undefined : db.roomMeta[roomId]),
  fullName: (memberId: string, fallback: string) => (live ? fallback : db.memberFullName[memberId] ?? fallback),
  scheduleShared: (memberId: string) => (live ? undefined : db.scheduleShared[memberId]),
  lowConfidence: () => (live ? {} : db.timetableLowConfidence),
  assignmentUncertain: () => (live ? [] : db.assignmentUncertain),
<<<<<<< HEAD
  agendaSourceLabel: (kind: string) => db.agendaSourceLabel[kind] ?? '직접 추가',
  conflictNote: (id: string | null) => (id && !live ? db.conflictNote[id] : id ? '이전 결정을 바꿨어요' : undefined),
  freeGrid: () => db.freeGrid,
=======
  // '막힌 작업 · 민영'처럼 시연용 이름이 섞인 라벨은 실제 모드에서 쓰지 않고 종류만 보여줘요.
  agendaSourceLabel: (kind: string) => (live ? LIVE_AGENDA_LABEL[kind] ?? '' : db.agendaSourceLabel[kind] ?? '직접 추가'),
  conflictNote: (id: string | null) => (id && !live ? db.conflictNote[id] : id ? '이전 결정을 바꿨어요' : undefined),
  freeGrid: () => (live ? { hours: db.freeGrid.hours, counts: db.freeGrid.counts.map((row) => row.map(() => 0)) } : db.freeGrid),
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  meetingVoters: (optionId: string) => (live ? [] : db.meetingVoters[optionId] ?? []),
  taskOrigin: (taskId: string) => (live ? undefined : db.taskOrigin[taskId]),
  aiStep: (stepId: string) => !live && db.aiSuggestedSteps.has(stepId),
  workload: () => (live ? [] : db.workload),
<<<<<<< HEAD
  ruleNote: () => db.ruleNote,
  readinessRemaining: (taskId: string) => (live ? undefined : db.readinessRemaining[taskId]),
  lateArrivals: (memberId: string) => (live ? undefined : db.lateArrivals[memberId]),
  firstLogin: () => (live ? false : db.firstLogin),
  kakaoNickname: () => db.kakaoNickname,
=======
  ruleNote: () => (live ? undefined : db.ruleNote),
  readinessRemaining: (taskId: string) => (live ? undefined : db.readinessRemaining[taskId]),
  lateArrivals: (memberId: string) => (live ? undefined : db.lateArrivals[memberId]),
  firstLogin: () => !live && db.firstLogin,
  kakaoNickname: () => (live ? '' : db.kakaoNickname),
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
};
