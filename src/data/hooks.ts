// 화면이 쓰는 데이터 훅. VITE_API_BASE_URL이 있으면 실제 API(A001~A089)를, 없으면 시연용 데이터(mocks/db.ts)를 써요.
// 화면 코드는 어느 쪽인지 몰라도 돼요.
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
import { api } from '../api/endpoints';
import { ApiError, USE_MOCK, waitForJob } from '../api/client';
import type * as T from '../api/types';
import { db, ME_MEMBER_ID, mockEvidenceEvents } from '../mocks/db';
import { agendaSourceLabel } from '../lib/meetingLabels';
import { rememberReportId } from '../lib/reportMemory';

const live = !USE_MOCK;
const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));
async function mock<V>(value: V | (() => V)): Promise<V> {
  await wait();
  const v = typeof value === 'function' ? (value as () => V)() : value;
  return structuredClone(v);
}
function q<V>(key: QueryKey, liveFn: () => Promise<V>, mockValue: V | (() => V), enabled = true, refetchInterval?: number, staleTime?: number) {
  return useQuery({
    queryKey: key,
    queryFn: () => (live ? liveFn() : mock(mockValue)),
    enabled,
    refetchInterval: live ? refetchInterval : undefined,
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

/** Job에는 진행률이 없어서 상태로 대략 보여줘요 */
function jobPercent(j: T.Job) {
  return j.status === 'SUCCEEDED' ? 100 : j.status === 'RUNNING' ? 60 : 15;
}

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
/**
 * 내 프로필(닉네임)을 먼저 확보해요. 새로고침 직후에는 멤버 목록이 내 정보(/me)보다 먼저 도착할 수 있고,
 * 그러면 닉네임을 몰라 '이 방에서 나는 누구인지'(myMemberId)를 못 찾아 내 제안·내 팔로업 판정이 전부 틀려져요.
 */
async function ensureProfile() {
  if (live && !profileNickname) {
    try {
      profileNickname = (await api.me()).nickname;
    } catch {
      /* 로그인 전이면 멤버 조회도 어차피 401이라 여기서는 무시해요 */
    }
  }
}
function findMe(roomId: string, members: T.Member[]) {
  // 서버의 멤버 목록에는 "이게 나"라는 표시가 없어서 닉네임으로 찾아요. 방에서 쓰는 이름은 프로필 이름과 다를 수 있으므로
  // ① 이 방에서 마지막으로 확인된 이름 → ② 프로필 이름 순서로 찾고, 찾으면 이 방의 이름으로 기억해 둬요.
  // (프로필 이름을 나중에 바꿔도 이미 아는 방에서는 계속 '나'를 찾을 수 있어요.)
  const active = members.filter((m) => m.status !== 'LEFT');
  const known = roomNicknames()[roomId];
  const me = (known ? active.find((m) => m.nickname === known) : undefined) ?? (profileNickname ? active.find((m) => m.nickname === profileNickname) : undefined);
  if (me) {
    myIdByRoom[roomId] = me.id;
    if (known !== me.nickname) rememberRoomNickname(roomId, me.nickname);
  }
  lastRoomId = roomId;
  return members;
}

/** 지금 로그인한 사람의 이 방 멤버 ID. 시연용 데이터에서는 민영이에요. 실제 서버에서는 멤버 목록을 받은 뒤에 알 수 있어요. */
export const myMemberId = (roomId?: string) => (live ? myIdByRoom[roomId ?? lastRoomId] ?? '' : ME_MEMBER_ID);
export const isMock = USE_MOCK;

// ── 사용자 ───────────────────────────────────────────
export const useMe = () => q(['me'], () => api.me().then((p) => ((profileNickname = p.nickname), p)), () => db.profile);
/**
 * 1-2 프로필 저장(A007, PATCH /users/me). 저장하면 내 정보 캐시도 바꾸고, 방에서 내가 누구인지 찾는 닉네임도 같이 갱신해요.
 * (예전 서버처럼 이 기능이 없으면 이 기기 화면에만 반영하고 넘어가요.)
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
    (c, p) => {
      c.setQueryData(['me'], p);
      if (live) profileNickname = p.nickname; // 방 안 '나' 판정(findMe)이 새 닉네임을 쓰게
    },
  );
};
/** 백엔드에 아직 없는 목록은 오류 대신 빈 목록으로 보여줘요. */
const emptyIfMissing = <V,>(fn: () => Promise<V[]>) => () =>
  fn().catch((e: unknown) => {
    if (e instanceof ApiError && e.code === 'NOT_IN_BACKEND') return [] as V[];
    throw e;
  });

// ── 시간표 ───────────────────────────────────────────
export const useTimetable = (enabled = true) => q(['timetable'], api.currentTimetable, () => db.timetable, enabled);
/**
 * 2-3 확인 화면용 시간표. 백엔드의 current(A013)는 확정된 시간표만 돌려줘요.
 * 방금 읽은 초안은 작업 결과(resourceId)로 A014에서 가져와야 해요.
 */
export const TIMETABLE_DRAFT_KEY = 'tm.timetableDraft';
/** 초안 한 개를 ID로 불러요(A014). id가 없으면 부르지 않아요. */
export const useTimetableById = (id: string | null) =>
  // 2-4에서 고친 수업 칸은 확정(A015) 전까지 이 캐시에만 있어요. 2-3이 다시 열릴 때 서버 초안을 새로 받으면
  // 고친 값이 사라지므로(staleTime 0이면 마운트마다 재요청) 초안은 다시 불러오지 않아요(Infinity).
  q(['timetable', 'draft', id], () => api.timetable(id as string), () => db.timetable, id !== null, undefined, Infinity);
export const useScheduleEvents = () => q(['schedule-events'], emptyIfMissing(api.scheduleEvents), () => db.scheduleEvents);
export const useConfirmTimetable = () =>
  useAct(
    ({ id, body }: { id: string; body: T.TimetableConfirm }) => api.confirmTimetable(id, body),
    ({ body }) => ((db.timetable.state = 'CONFIRMED'), (db.timetable.version += 1), (db.timetable.events = body.events.map((e, i) => ({ ...e, id: db.timetable.events[i]?.id ?? `c${i}` }))), db.timetable),
    [['timetable'], ['timetable-draft']],
    (c, t) => {
      sessionStorage.removeItem(TIMETABLE_DRAFT_KEY);
      c.setQueryData(['timetable'], t);
    },
  );
export const useAddScheduleEvent = () =>
  useAct((b: T.ScheduleEventInput) => api.addScheduleEvent(b), (b) => {
    const e = { ...b, id: `s${Date.now()}` } as T.ScheduleEvent;
    db.scheduleEvents.push(e);
    return e;
  }, [['schedule-events']]);
/**
 * 시간표 사진 읽기 시작 → 작업 완료까지 기다려요 (A012 + A010).
 *
 * 같은 사진으로 이미 읽는 중이면 새로 요청하지 않고 그 작업을 같이 기다려요.
 * 개발 모드(React StrictMode)에서는 화면 효과가 두 번 실행되어 읽기 요청이 2개 나가고,
 * 동시에 AI를 부른 쪽이 실패(DEPENDENCY_UNAVAILABLE)하면 성공했는데도 "읽지 못했어요"가 잠깐 떴어요.
 */
const timetableReads = new Map<string, { promise: Promise<T.Job | null>; listeners: Set<(p: number) => void> }>();
export function readTimetable(fileId: string, onProgress: (p: number) => void): Promise<T.Job | null> {
  let run = timetableReads.get(fileId);
  if (!run) {
    const listeners = new Set<(p: number) => void>();
    const promise = runTimetableRead(fileId, (p) => listeners.forEach((fn) => fn(p))).finally(() => timetableReads.delete(fileId));
    run = { promise, listeners };
    timetableReads.set(fileId, run);
  }
  run.listeners.add(onProgress);
  return run.promise;
}
/**
 * 끝난 읽기 작업(성공·실패 모두)이 만든 초안 시간표 ID(A010 resourceId)를 기억해요.
 * 성공하면 2-3이 그 초안을 열어 읽은 칸을 보여주고, 실패해도(시간표 작업은 manualEntryAvailable이 늘 true)
 * 같은 초안(칸이 없는 상태)을 열어 직접 칸을 채울 수 있어요. 확정(A015) 전에는 A013(current)이 404라서 꼭 필요해요.
 */
function rememberDraft(job: T.Job) {
  if (job.resourceId) sessionStorage.setItem(TIMETABLE_DRAFT_KEY, job.resourceId);
}
/** 모의(시연) 모드에서 읽는 척 진행률만 올려요. */
async function fakeProgress(onProgress: (p: number) => void) {
  for (let p = 0; p <= 100; p += 4) {
    onProgress(p);
    await wait(120);
  }
  return null;
}
async function runTimetableRead(fileId: string, onProgress: (p: number) => void): Promise<T.Job | null> {
  if (live) {
    const acc = await api.startTimetableRead({ fileId });
    const job = await waitForJob(acc, (j) => onProgress(jobPercent(j)));
    rememberDraft(job);
    return job;
  }
  return fakeProgress(onProgress);
}
/**
 * 실패한 시간표 읽기를 다시 시작하고 끝날 때까지 기다려요 (A011 + A010).
 * BE는 같은 초안·같은 사진으로 새 작업을 만들어요(칸이 없는 FAILED 초안일 때만 받아 줘요). 새 작업의 ID로 기다려요.
 */
export async function retryTimetableRead(jobId: string, onProgress: (p: number) => void): Promise<T.Job | null> {
  if (live) {
    const acc = await api.retryJob(jobId);
    const job = await waitForJob(acc, (j) => onProgress(jobPercent(j)));
    rememberDraft(job);
    return job;
  }
  return fakeProgress(onProgress);
}

// ── 방 ───────────────────────────────────────────────
export const useRooms = () => q(['rooms'], () => api.rooms().then((p) => p.items), () => db.rooms);
export const useRoom = (roomId: string) => q(['room', roomId], () => api.room(roomId), () => db.rooms.find((r) => r.id === roomId) ?? db.rooms[0]);
/**
 * 방 설정 바꾸기(A023, PATCH /rooms/{roomId}). 지금은 방장이 고충 처리 시각(complaintBatchTime)을 바꾸는 데 써요.
 * BE 는 version(필수)과 바꿀 필드만 받고, 정의 안 된 필드는 400 이에요. 응답은 갱신된 방(version 포함)이라
 * ['room', roomId] 캐시에 바로 넣어서, 같은 방 정보를 보는 화면(6-6 승인 카드의 게시 시각 등)도 즉시 새 값을 봐요.
 */
export const useUpdateRoom = (roomId: string) =>
  useAct(
    (b: T.RoomPatch) => api.updateRoom(roomId, b),
    (b) => {
      // 시연 모드: 실제 서버처럼 값을 바꾸고 version 을 하나 올려요.
      const room = db.rooms.find((r) => r.id === roomId) ?? db.rooms[0];
      if (b.complaintBatchTime) room.complaintBatchTime = b.complaintBatchTime;
      if (b.name) room.name = b.name;
      if (b.deadlineAt) room.deadlineAt = b.deadlineAt;
      room.version += 1;
      return room;
    },
    [['room', roomId], ['rooms']],
    (qc, room) => qc.setQueryData(['room', roomId], room),
  );
export const useMembers = (roomId: string, enabled = true) =>
  q(['members', roomId], () => ensureProfile().then(() => api.members(roomId)).then((list) => findMe(roomId, list)), () => db.members[roomId] ?? db.members.r1, enabled);
/** 이 방에서 쓰는 내 이름 바꾸기(A025, PATCH /rooms/{roomId}/members/me). 바꾸면 방 안에서 '나'를 찾는 이름도 같이 갱신해요. */
export const useRenameMyRoomNickname = (roomId: string) =>
  useAct(
    (b: T.MemberName) => api.updateMyRoomNickname(roomId, b),
    (b) => {
      const me = (db.members[roomId] ?? db.members.r1).find((m) => m.id === ME_MEMBER_ID);
      if (me) me.nickname = b.nickname;
      return me as T.Member;
    },
    [['members', roomId]],
    (_c, m) => {
      if (live && m) rememberRoomNickname(roomId, m.nickname);
    },
  );
export const useCreateRoom = () =>
  useAct((b: T.RoomInput) => api.createRoom(b), (b) => {
    const room: T.Room = { ...db.rooms[0], id: `r${Date.now()}`, name: b.name, deadlineAt: b.deadlineAt, progressPercent: 0, phase: 'PLANNING', isDemo: false, nextMeetingId: null, nextMilestoneId: null };
    db.rooms.unshift(room);
    db.members[room.id] = [{ ...db.members.r1[0] }];
    db.roomMeta[room.id] = { memberCount: 1, taskCount: 0, courseName: b.name, goal: '', startedOn: new Date().toISOString().slice(0, 10) };
    return room;
  }, [['rooms']], (_c, room, b) => b.nickname && rememberRoomNickname(room.id, b.nickname));
/**
 * 초대 링크 발급(A026, POST). 서버는 방장만 발급할 수 있어서(아니면 403) enabled로 방장일 때만 요청해요.
 * 요청을 만들어 내는 POST라서 같은 화면에서 다시 불러오지 않게 staleTime을 무한으로 두고,
 * 창 포커스·재연결·다시 마운트로도 재발급하지 않게 막아요.
 */
export const useInvite = (roomId: string, enabled = true) =>
  useQuery({
    queryKey: ['invite', roomId],
    queryFn: () => (live ? api.createInvite(roomId) : mock(db.invite)),
    enabled,
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // 403 같은 4xx는 다시 해도 같고, 발급 POST를 여러 번 보내지 않도록 재시도하지 않아요.
    retry: false,
  });
export const useInvitePreview = (token: string) => q(['invite-preview', token], () => api.invitePreview(token), () => db.invitePreview);
export const useJoinRoom = () =>
  useAct((b: T.JoinRoom) => api.joinRoom(b), (b) => {
    // 시연용 데이터에서도 A029 규칙을 따라요: 확정 시간표가 없으면 409, 같은 닉네임이 있으면 409.
    if (db.timetable.state !== 'CONFIRMED') throw new ApiError(409, { code: 'TIMETABLE_REQUIRED', message: '먼저 시간표를 등록해 주세요.' });
    if (db.members.r1.some((m) => m.nickname === b.nickname)) throw new ApiError(409, { code: 'NICKNAME_TAKEN', message: '이 방에 같은 닉네임이 있어요.' });
    return db.rooms[0];
  }, [['rooms']], (_c, room, b) => room?.id && rememberRoomNickname(room.id, b.nickname));
export const useDemoAdvance = (roomId: string) =>
  useAct((days: number) => api.demoAdvance(roomId, { days }), (days) => ({ roomNow: new Date(Date.parse('2026-11-26T10:20:00+09:00') + days * 86400000).toISOString(), triggerCount: days, runIds: [] }) as T.DemoResult, [['messages', roomId], ['votes', roomId], ['private', roomId], ...taskKeys(roomId)]);
// 데모 "다음 상황으로". mock은 투표 마감 시각(mock 기준 시각 + 8시간)으로 이동한 것처럼 응답해요.
export const useDemoNext = (roomId: string) =>
  useAct(() => api.demoNext(roomId), () => ({ roomNow: new Date(Date.parse('2026-11-26T10:20:00+09:00') + 8 * 3600000).toISOString(), triggerCount: 1, runIds: [], eventKind: 'VOTE_CLOSE' }) as T.DemoNextResult, [['messages', roomId], ['votes', roomId], ['private', roomId], ...taskKeys(roomId)]);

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
    [['meeting-vote', roomId], ['votes', roomId], ['meeting', roomId]],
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
export const useParticipants = (roomId: string, meetingId: string) => q(['participants', roomId, meetingId], () => api.participants(roomId, meetingId), () => db.participants, true, TASK_POLL_MS);
export const useConsent = (roomId: string, meetingId: string) =>
  useAct(() => api.consentRecording(roomId, meetingId), () => {
    const p = db.participants.find((x) => x.memberId === ME_MEMBER_ID)!;
    p.recordingConsented = true;
    return p;
  }, [['participants', roomId, meetingId]], (_c, p) => p.memberId && (myIdByRoom[roomId] = p.memberId));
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
// 이미 서버에 올린 녹음 파일의 id. 정리가 실패해 "다시 시도"할 때 큰 파일을 또 올리지 않고 같은 파일로 A048만 다시 불러요.
// 정리가 성공하면 지워요(메모리 값이라 새로고침하면 사라져요).
const uploadedRecordingIds = new Map<string, string>();

/** 정리 job이 FAILED로 끝났을 때 던지는 오류. code는 job.errorCode(EXTRACTION_FAILED 등)예요. */
export class JobFailedError extends ApiError {
  readonly jobId: string;
  constructor(job: T.Job) {
    // HTTP 응답이 아니라 job 상태라서 status는 0으로 둬요(4xx 재시도 판정 등에 걸리지 않게).
    super(0, { code: job.errorCode ?? 'INTERNAL_ERROR', message: '회의 정리에 실패했어요' });
    this.jobId = job.id;
  }
}

/**
 * BE 공개 stage -> 5-4 화면 단계 번호. 화면 단계: 0 녹음 올리기, 1 받아쓰고 화자 구분, 2 결정·할 일 정리, 3 할 일 배분안.
 * BE 공개 stage는 CONVERT, STT, EXTRACT, ASSIGN 뿐이고 QUEUED일 때는 null이에요(변환·음성 인식이 둘 다 1단계).
 * 이 함수를 부르는 시점에는 업로드가 끝났으므로 최소 1이에요.
 */
export function recordingStageIndex(j: T.Job): number {
  if (j.stage === 'ASSIGN') return 3;
  if (j.stage === 'EXTRACT') return 2;
  return 1;
}

/** 회의 정리 작업을 끝날 때까지 기다려요. FAILED면(BE는 회의를 SCHEDULED로 되돌려요) 오류를 던져 회의록으로 넘어가지 않게 해요. */
async function waitForRecordingJob(acc: T.Accepted, onProgress: (stage: number, p: number) => void) {
  const job = await waitForJob(acc, (j) => onProgress(recordingStageIndex(j), jobPercent(j)));
  if (job.status === 'FAILED') throw new JobFailedError(job);
}

export function processRecording(roomId: string, meetingId: string, file: File | null, onProgress: (stage: number, p: number) => void): Promise<void> {
  // 시연 모드는 가짜 진행이라 공유할 필요가 없어요.
  if (!live) return runRecording(roomId, meetingId, file, onProgress);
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
  if (live) {
    const key = `${roomId}:${meetingId}`;
    let fileId = uploadedRecordingIds.get(key);
    if (!fileId) {
      // 새로고침하면 메모리의 파일이 사라져요. BE 회의 응답에는 진행 중인 jobId가 없어서 서버 쪽 작업도 다시 이을 수 없으므로,
      // 가짜로 진행하는 척하지 않고 오류로 알려 5-1로 돌려보내요.
      if (!file) throw new ApiError(0, { code: 'RECORDING_FILE_LOST', message: '녹음 파일 정보를 잃었어요. 회의 시작 화면에서 다시 올려 주세요.' });
      fileId = (await api.uploadFile(file, 'RECORDING', roomId)).id;
      uploadedRecordingIds.set(key, fileId);
    }
    onProgress(1, 100);
    const acc = await api.startRecordingProcess(roomId, meetingId, { fileId });
    await waitForRecordingJob(acc, onProgress);
    uploadedRecordingIds.delete(key);
    return;
  }
  for (let stage = 0; stage < 4; stage++) {
    for (let p = 0; p <= 100; p += 20) {
      onProgress(stage, p);
      await wait(90);
    }
  }
}
export const useMinutes = (roomId: string, meetingId: string) => q(['minutes', roomId, meetingId], () => api.minutes(roomId, meetingId), () => db.minutes, true, TASK_POLL_MS);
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
// 악마의 변호인(A054)은 P2라 아직 서버에 없어요(404 또는 NOT_IN_BACKEND). 오류가 아니라 "카드 없음"으로 보고 빈 목록을 돌려줘요.
export const useDevilCards = (roomId: string, meetingId: string) =>
  q(
    ['devil', roomId, meetingId],
    emptyIfMissing(() => api.devilCards(roomId, meetingId).catch((e) => { if (e instanceof ApiError && e.status === 404) return [] as typeof db.devilCards; throw e; })),
    () => db.devilCards,
  );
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
export const useOffers = (roomId: string, taskId: string) => q(['offers', roomId, taskId], () => api.offers(roomId, taskId), () => db.offers[taskId] ?? [], true, TASK_POLL_MS);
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
    [['offers'], ...taskKeys(roomId)],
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
    taskKeys(roomId),
    (qc, t) => putTask(qc, roomId, t),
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
    taskKeys(roomId),
    (qc, t) => putTask(qc, roomId, t),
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
  }, taskKeys(roomId), (qc, t) => putTask(qc, roomId, t));

// ── 투표·대화 ────────────────────────────────────────
export const useVotes = (roomId: string) => q(['votes', roomId], () => api.votes(roomId).then((p) => p.items), () => db.votes, true, TASK_POLL_MS);
// 백엔드는 대화를 최신순으로 줘요(A070·A072). 화면은 위에서 아래로 오래된 순이라 순서를 바꿔요.
const oldestFirst = (items: T.Message[]) =>
  items.slice().sort((x, y) => (BigInt(x.sequence) < BigInt(y.sequence) ? -1 : BigInt(x.sequence) > BigInt(y.sequence) ? 1 : 0));
export const useMessages = (roomId: string) => q(['messages', roomId], () => api.messages(roomId).then((p) => oldestFirst(p.items)), () => db.messages, true, CHAT_POLL_MS);
export const useSendMessage = (roomId: string) =>
  useAct((b: T.MessageInput) => api.sendMessage(roomId, b), (b) => {
    const m: T.Message = { ...db.messages[1], id: `ms${Date.now()}`, sequence: String(Date.now()), kind: 'REPLY', body: b.text, senderKind: 'MEMBER', senderMemberId: ME_MEMBER_ID, createdAt: new Date().toISOString(), voteId: null, traceAvailable: false };
    db.messages.push(m);
    return m;
  }, [['messages', roomId]]);
export const useTrace = (roomId: string, messageId: string | null) =>
  q(['trace', roomId, messageId], () => api.trace(roomId, messageId!), () => db.traces[messageId ?? ''] ?? db.traces.ms1, messageId !== null);
export const usePrivateMessages = (roomId: string) => q(['private', roomId], () => api.privateMessages(roomId).then((p) => oldestFirst(p.items)), () => db.privateMessages, true, CHAT_POLL_MS);
export const useSendPrivate = (roomId: string) =>
  useAct((b: T.MessageInput) => api.sendPrivateMessage(roomId, b), (b) => {
    const m: T.Message = { ...db.privateMessages[0], id: `pm${Date.now()}`, body: b.text, createdAt: new Date().toISOString() };
    db.privateMessages.push(m);
    return m;
  }, [['private', roomId]]);
// 내 고충 목록(A074). 상태는 에이전트가 따로 바꾸므로 대화처럼 자주 다시 받아요.
export const useMyComplaints = (roomId: string) => q(['complaints', roomId], () => api.myComplaints(roomId), () => db.complaints, true, CHAT_POLL_MS);
export const useApproval = (roomId: string, approvalId: string | null) =>
  q(['approval', roomId, approvalId], () => api.approval(roomId, approvalId!), () => db.approval, approvalId !== null);
export const useRespondApproval = (roomId: string) =>
  useAct(
    ({ approval, decision }: { approval: T.Approval; decision: T.ApprovalResponse['decision'] }) =>
      api.respondApproval(roomId, approval.id, { proposalVersion: approval.proposalVersion, contentHash: approval.contentHash, decision }),
    ({ decision }) => ((db.approval.status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED'), db.approval),
    [['approval', roomId], ['complaints', roomId], ['messages', roomId], ['private', roomId], ...taskKeys(roomId)],
  );

// ── 점검·리포트 ──────────────────────────────────────
// 제출 전 점검(A080, P1)은 점검을 한 번도 안 돌린 방이면 404고, 백엔드에 아직 없으면 NOT_IN_BACKEND예요. 둘 다 오류가 아니라
// "아직 결과 없음"이라서 null로 바꿔 방 홈의 점검 카드만 숨겨요. 다른 오류는 그대로 둬요.
export const useReadiness = (roomId: string) =>
  q<T.Readiness | null>(
    ['readiness', roomId],
    () => api.readiness(roomId).catch((e) => { if (e instanceof ApiError && (e.status === 404 || e.code === 'NOT_IN_BACKEND')) return null; throw e; }),
    () => db.readiness,
  );
export const useReport = (roomId: string, reportId: string) => q(['report', roomId, reportId], () => api.report(roomId, reportId), () => db.report, true, TASK_POLL_MS);
// A081은 Report를 바로 돌려줘요(작업 ID 아님). 백엔드에 점검(A079)이 없어서 7-1에서 바로 만들어요.
export const useCreateReport = (roomId: string) =>
  useAct(
    (b: T.ReportInput) => api.createReport(roomId, b),
    () => db.report,
    [['report', roomId]],
    // 목록 API 가 없어서, 만든 reportId 를 기억해 두어야 방 홈에서 다시 열 수 있어요(lib/reportMemory.ts 설명 참고).
    (_qc, rp) => live && rp?.id && rememberReportId(roomId, rp.id),
  );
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

/** 시연용 데이터에만 있는 값 (API v0.3 외부 API에 없음). 실제 서버에서는 비어 있어요. */
export const extras = {
  roomMeta: (roomId: string) => (live ? undefined : db.roomMeta[roomId]),
  /** 시연 모드에서 방 홈의 기여 기록 리포트 띠가 바로 여는 시연용 리포트 id */
  demoReportId: () => db.report.id,
  fullName: (memberId: string, fallback: string) => (live ? fallback : db.memberFullName[memberId] ?? fallback),
  scheduleShared: (memberId: string) => (live ? undefined : db.scheduleShared[memberId]),
  lowConfidence: () => (live ? {} : db.timetableLowConfidence),
  assignmentUncertain: () => (live ? [] : db.assignmentUncertain),
  // 실제 서버에서는 시연용 사전(막힌 작업 · 민영 등)을 쓰지 않고 서버 출처 값(AgendaSourceKind)을 라벨로 바꿔요.
  agendaSourceLabel: (kind: string) => (live ? agendaSourceLabel(kind) : db.agendaSourceLabel[kind] ?? agendaSourceLabel(kind)),
  conflictNote: (id: string | null) => (id && !live ? db.conflictNote[id] : id ? '이전 결정을 바꿨어요' : undefined),
  freeGrid: () => db.freeGrid,
  meetingVoters: (optionId: string) => (live ? [] : db.meetingVoters[optionId] ?? []),
  taskOrigin: (taskId: string) => (live ? undefined : db.taskOrigin[taskId]),
  aiStep: (stepId: string) => !live && db.aiSuggestedSteps.has(stepId),
  workload: () => (live ? [] : db.workload),
  readinessRemaining: (taskId: string) => (live ? undefined : db.readinessRemaining[taskId]),
  lateArrivals: (memberId: string) => (live ? undefined : db.lateArrivals[memberId]),
  firstLogin: () => (live ? false : db.firstLogin),
  // 실제 서버에서는 시연용 이름을 쓰지 않고 내 정보(A006)의 닉네임이 기본값이에요.
  kakaoNickname: () => (live ? '' : db.kakaoNickname),
};
