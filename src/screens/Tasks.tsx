// 6-1 할 일 배분안, 6-2 할 일 보드, 6-3 할 일 상세 (체크리스트), 6-4 할 일 직접 추가
import { useMemo, useState } from 'react';
// 할 일 4개 화면 전용 스타일(시안 6-1~6-4). 공통 global.css는 건드리지 않고 여기서 더 구체적인 선택자로 덮어써요.
import '../styles/tasks.css';
import { Icon } from '../components/Icon';
import { Avatar, Button, Card, Chip, ErrorBox, Field, Loading, Notice, Progress, Screen, Segmented, comingSoon, type Tone } from '../components/ui';
import { USE_MOCK, errorMessage } from '../api/client';
import type * as T from '../api/types';
import {
  extras,
  myMemberId,
  suggestSteps,
  useAddTask,
  useAssignment,
  useCheckStep,
  useMembers,
  useMinutes,
  useOffers,
  useRespondOffer,
  useSetSteps,
  useTask,
  useTaskEvents,
  useTasks,
} from '../data/hooks';
import { daysUntil, formatDayTime, formatDayWithWeekday, formatFullDate, fromDateInput, sizeLabel, today, toDateInput } from '../lib/date';
import { Link, navigate } from '../router';
import { MANUAL_TASK_SUBMIT_ENABLED } from '../lib/features';
import { avatarTone } from './Rooms';

const nameOf = (members: T.Member[] | undefined, id: string | null) => members?.find((m) => m.id === id)?.nickname ?? '';
type StatusKey = 'TODO' | 'IN_PROGRESS' | 'DONE' | 'LATE';
const statusOf = (t: T.Task): StatusKey => (t.status === 'DONE' ? 'DONE' : t.overdue ? 'LATE' : t.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'TODO');
const STATUS: Record<StatusKey, { label: string; tone: Tone }> = {
  TODO: { label: '할 일', tone: 'gray' },
  IN_PROGRESS: { label: '진행 중', tone: 'primary' },
  DONE: { label: '완료', tone: 'ok' },
  LATE: { label: '지연', tone: 'danger' },
};

// 시안 6-4 카드 오른쪽의 아래 화살표. 공통 Icon에 없어서 이 화면에서만 쓰는 작은 SVG로 둬요.
function Chevron() {
  return (
    <svg className="task-pick__chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

// ── 6-1 ───────────────────────────────────────────────
export function TaskAssignments({ roomId, meetingId }: { roomId: string; meetingId: string }) {
  const tasks = useTasks(roomId);
  const members = useMembers(roomId);
  const minutes = useMinutes(roomId, meetingId);
  const workload = extras.workload();
  // 이번 회의에서 나온 할 일 (회의록 후보 제목과 같은 할 일)
  const titles = new Set(minutes.data?.taskCandidates.map((c) => c.title) ?? []);
  const list = (tasks.data ?? []).filter((t) => titles.has(t.title) && t.status !== 'DONE');
  return (
    <Screen title="할 일 배분안" back={`/rooms/${roomId}/meetings/${meetingId}/minutes`} footer={<Button onClick={() => navigate(`/rooms/${roomId}/tasks`)}>할 일 보드로</Button>}>
      {workload.length > 0 && (
        <Card className="task-load" title="이번 주 업무량" aside={<span className="muted small">배정 / 가용 시간</span>}>
          <ul className="list">
            {workload.map((w) => {
              const n = nameOf(members.data, w.memberId);
              const pct = (w.assignedMinutes / w.availableMinutes) * 100;
              return (
                <li key={w.memberId} className="load">
                  <span className="load__name">{n}</span>
                  <Progress value={pct} tone={w.examAdjusted ? 'warn' : pct > 85 ? 'danger' : 'primary'} label={`${n} 업무량`} />
                  <span className="load__num num small">
                    {w.examAdjusted ? `시험 주간 · ${w.assignedMinutes / 60}/${w.availableMinutes / 60}` : `${w.assignedMinutes / 60} / ${w.availableMinutes / 60}시간`}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {!tasks.data && <Loading />}
      {list.map((t) => (
        <OfferCard key={t.id} roomId={roomId} task={t} members={members.data} />
      ))}
    </Screen>
  );
}
// onlyProposed: 할 일 보드처럼 "지금 답을 기다리는 제안"만 보여 줄 때 켜요. 응답이 끝난 제안(수락함·거절함)이나 제안이 없으면 아무것도 그리지 않아요.
// (회의록 배분안 화면은 기존처럼 끄고 써서, 수락한 결과도 계속 보여 줘요.)
function OfferCard({ roomId, task, members, onlyProposed = false }: { roomId: string; task: T.Task; members: T.Member[] | undefined; onlyProposed?: boolean }) {
  const offers = useOffers(roomId, task.id);
  const respond = useRespondOffer(roomId);
  const [error, setError] = useState<string | null>(null);
  // 답을 기다리는 제안이 있으면 그것을 먼저 보여요. 예전에 수락한 제안과 새 제안(재배분 투표의 "담당 변경")이 함께 있을 때
  // 목록 순서대로 첫 번째 수락/대기 제안을 고르면 예전 "수락함"이 새 제안을 가려요.
  const o = onlyProposed
    ? offers.data?.find((x) => x.status === 'PROPOSED')
    : offers.data?.find((x) => x.status === 'PROPOSED') ?? offers.data?.find((x) => x.status === 'ACCEPTED') ?? offers.data?.[0];
  if (!o) return null;
  const n = nameOf(members, o.memberId);
  const answer = async (decision: 'ACCEPT' | 'REJECT') => {
    setError(null);
    try {
      await respond.mutateAsync({ taskId: task.id, offerId: o.id, decision });
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <Card className="task-offer" title={task.title} aside={<Chip tone="outline">{sizeLabel(task.estimatedMinutes)}</Chip>}>
      <div className="row small task-offer__who">
        <Avatar name={n} size={24} tone={avatarTone(o.memberId)} />
        <strong>{n}님에게 제안</strong>
        <span className="muted">· {formatDayWithWeekday(task.dueAt)}까지</span>
      </div>
      <p className="reason">{o.reason}</p>
      {o.status === 'ACCEPTED' ? (
        <Chip tone="ok" icon="check">수락함</Chip>
      ) : o.status === 'REJECTED' ? (
        <Chip tone="gray">거절함 · 에이전트가 다른 사람을 찾아요</Chip>
      ) : o.memberId !== myMemberId(roomId) ? (
        // 남에게 온 제안은 본인만 답할 수 있어요(다른 사람이 누르면 서버가 403). 버튼 대신 기다리는 중이라고 알려요.
        <Chip tone="gray">{n}님의 답을 기다리고 있어요</Chip>
      ) : (
        <div className="btn-row task-offer__btns">
          {/* 시안은 '수락'이 넓은 보라 버튼, '거절'이 회색 버튼이라 수락을 먼저 둬요. */}
          <Button onClick={() => answer('ACCEPT')} disabled={respond.isPending}>수락</Button>
          <Button variant="secondary" onClick={() => answer('REJECT')} disabled={respond.isPending}>거절</Button>
        </div>
      )}
      {error && <Notice title="답하지 못했어요">{error}</Notice>}
    </Card>
  );
}

// ── 6-2 ───────────────────────────────────────────────
type Filter = 'ALL' | StatusKey;
export function TaskBoard({ roomId }: { roomId: string }) {
  const tasks = useTasks(roomId);
  const members = useMembers(roomId);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [day, setDay] = useState<string | null>(null);
  const base = today() < '2026-11-25' ? '2026-11-25' : today();
  const days = useMemo(() => Array.from({ length: 5 }, (_, i) => {
    const d = new Date(Date.parse(base + 'T00:00:00+09:00') + i * 86400000);
    return toDateInput(d.toISOString());
  }), [base]);
  const list = (tasks.data ?? []).filter((t) => (filter === 'ALL' || statusOf(t) === filter) && (!day || toDateInput(t.dueAt) === day));
  const order: StatusKey[] = ['LATE', 'IN_PROGRESS', 'TODO', 'DONE'];
  list.sort((a, b) => order.indexOf(statusOf(a)) - order.indexOf(statusOf(b)) || a.dueAt.localeCompare(b.dueAt));
  return (
    <Screen
      title="할 일"
      back={`/rooms/${roomId}`}
      right={<button type="button" className="icon-btn" aria-label="할 일 추가" onClick={() => navigate(`/rooms/${roomId}/tasks/new`)}><Icon name="plus" size={20} /></button>}
      nav={{ roomId, active: 'tasks' }}
    >
      <div className="days task-days" role="tablist" aria-label="마감 날짜">
        {days.map((d) => {
          const on = d === day;
          return (
            <button key={d} type="button" role="tab" aria-selected={on} className={`days__item${on ? ' days__item--on' : ''}`} onClick={() => setDay(on ? null : d)}>
              <span className="small">{Number(d.slice(5, 7))}월</span>
              <strong className="num">{Number(d.slice(8, 10))}</strong>
              <span className="small">{formatDayWithWeekday(d).slice(-2, -1)}</span>
            </button>
          );
        })}
      </div>
      <div className="chips chips--scroll task-filters" role="tablist" aria-label="상태">
        {(['ALL', 'TODO', 'IN_PROGRESS', 'DONE', 'LATE'] as Filter[]).map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} className={`pill task-filter${filter === f ? ' pill--on task-filter--on' : ''}`} onClick={() => setFilter(f)}>
            {f === 'ALL' ? '전체' : STATUS[f].label}
          </button>
        ))}
      </div>
      {tasks.isError && <ErrorBox message={errorMessage(tasks.error)} onRetry={() => tasks.refetch()} />}
      {!tasks.data && !tasks.isError && <Loading />}
      {tasks.data && list.length === 0 && <p className="muted center">이 조건의 할 일이 없어요.</p>}
      {/* 담당 제안(재배분 투표의 "담당 변경", 직접 지정 등)은 대화에 나오지 않고 서버에만 쌓여서, 받은 사람이 수락할 곳이 필요해요.
          끝나지 않은 할 일마다 답을 기다리는 제안이 있으면 목록 위에 수락·거절 카드를 보여요. 상태 필터와 상관없이 항상 보여요. */}
      {(tasks.data ?? []).filter((t) => t.status !== 'DONE' && t.status !== 'CANCELLED').map((t) => (
        <OfferCard key={`offer-${t.id}`} roomId={roomId} task={t} members={members.data} onlyProposed />
      ))}
      <ul className="list">
        {list.map((t) => {
          const s = statusOf(t);
          const n = nameOf(members.data, t.assigneeMemberId);
          const done = t.steps.filter((x) => x.completedAt).length;
          const late = -daysUntil(t.dueAt, s === 'LATE' && today() < t.dueAt.slice(0, 10) ? '2026-11-28' : today());
          const origin = extras.taskOrigin(t.id);
          return (
            <li key={t.id}>
              <Link to={`/rooms/${roomId}/tasks/${t.id}`} className={`card task-row task-row--${s.toLowerCase()}`}>
                {/* 윗줄: 출처 라벨(왼쪽) + 담당 아바타(오른쪽). 미배정이면 회색 '?' */}
                <span className="task-row__top">
                  <span className="task-row__origin ellipsis">{origin}{!t.assigneeMemberId ? `${origin ? ' · ' : ''}담당자 없음` : ''}</span>
                  <Avatar name={n || '?'} size={26} tone={t.assigneeMemberId ? avatarTone(t.assigneeMemberId) : 'gray'} />
                </span>
                {/* 제목: 길면 한 줄 말줄임(min-width:0으로 카드가 늘어나지 않게) */}
                <strong className="task-row__title ellipsis">{t.title}</strong>
                {/* 아랫줄: 시계 아이콘 + 마감 + 단계, 오른쪽에 상태 칩 */}
                <span className="task-row__meta">
                  <span className="task-row__due">
                    <Icon name="clock" size={14} />
                    <span className="ellipsis">
                      {formatDayWithWeekday(t.dueAt)}{s === 'LATE' ? ` · ${Math.max(1, late)}일 지남` : ''} · 단계 {done}/{t.steps.length}
                    </span>
                  </span>
                  <span className={`task-status task-status--${s.toLowerCase()}`}>{STATUS[s].label}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}

// ── 6-3 ───────────────────────────────────────────────
export function TaskDetail({ roomId, taskId }: { roomId: string; taskId: string }) {
  const task = useTask(roomId, taskId);
  const members = useMembers(roomId);
  const events = useTaskEvents(roomId, taskId);
  const assignment = useAssignment(roomId);
  const check = useCheckStep(roomId, taskId);
  const setSteps = useSetSteps(roomId, taskId);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (task.isError) return <Screen title="할 일" back={`/rooms/${roomId}/tasks`}><ErrorBox message={errorMessage(task.error)} onRetry={() => task.refetch()} /></Screen>;
  if (!task.data) return <Screen title="할 일" back={`/rooms/${roomId}/tasks`}><Loading /></Screen>;
  const t = task.data;
  const s = statusOf(t);
  const done = t.steps.filter((x) => x.completedAt).length;
  const rubric = (assignment.data?.confirmed ?? assignment.data?.draft)?.rubricItems.filter((r) => r.id && t.rubricItemIds.includes(r.id)) ?? [];
  const mine = t.assigneeMemberId === myMemberId(roomId);
  // A061·A062 단계 추가·체크는 현재 담당자 또는 방장만 가능해요(BE TaskEditGuard.lockForEdit: 아니면 403).
  const iAmOwner = (members.data ?? []).some((x) => x.id === myMemberId(roomId) && x.role === 'OWNER');
  const canEdit = mine || iAmOwner;
  const toggle = async (step: T.TaskStep, version = t.version): Promise<T.Task | null> => {
    setError(null);
    try {
      return await check.mutateAsync({ stepId: step.id, completed: !step.completedAt, version });
    } catch (e) {
      setError(errorMessage(e));
      return null;
    }
  };
  const addStep = async () => {
    const v = text.trim();
    setAdding(false);
    setText('');
    if (!v) return;
    try {
      await setSteps.mutateAsync({ version: t.version, steps: [...t.steps.map((x) => ({ id: x.id, text: x.text })), { text: v }] });
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  // 단계를 하나 끝낼 때마다 서버가 version을 올려요. 다음 단계는 방금 받은 version으로 보내야 충돌이 나지 않아요.
  const finishAll = async () => {
    let version = t.version;
    for (const step of t.steps.filter((x) => !x.completedAt)) {
      const next = await toggle(step, version);
      if (!next) return;
      version = next.version;
    }
  };
  const lateDays = s === 'LATE' ? Math.max(1, -daysUntil(t.dueAt, today() < t.dueAt.slice(0, 10) ? '2026-11-28' : today())) : 0;
  return (
    <Screen
      title=""
      back={`/rooms/${roomId}/tasks`}
      footer={
        s !== 'DONE' && mine ? (
          <div className="btn-row task-footer">
            <Button variant="secondary" onClick={() => navigate(`/rooms/${roomId}/agent`)}>재배분 요청</Button>
            <Button onClick={finishAll} disabled={check.isPending}>남은 단계 모두 완료</Button>
          </div>
        ) : undefined
      }
    >
      {/* 상태 칩(지연은 분홍)과 출처 칩(회색)을 나란히 */}
      <div className="row task-badges">
        <span className={`task-status task-status--${s.toLowerCase()}`}>{s === 'LATE' ? `지연 ${lateDays}일` : STATUS[s].label}</span>
        {extras.taskOrigin(t.id) && <span className="task-status task-status--origin">{extras.taskOrigin(t.id)}에서 생성</span>}
      </div>
      <h1 className="page-title task-title">{t.title}</h1>
      <Card className="facts task-facts">
        <div><span className="muted small">담당</span><strong className="small">{t.assigneeMemberId ? extras.fullName(t.assigneeMemberId, nameOf(members.data, t.assigneeMemberId)) : '없음'}</strong></div>
        <div><span className="muted small">마감</span><strong className="small">{formatDayWithWeekday(t.dueAt)}</strong></div>
        <div><span className="muted small">크기</span><strong className="small">{sizeLabel(t.estimatedMinutes)}</strong></div>
      </Card>
      {/* 시안: 담당·마감·크기 바로 아래에 '연결된 평가 항목'을 아이콘 타일과 함께 보여줘요. */}
      {rubric.length > 0 && (
        <Card className="task-rubric">
          <span className="task-tile" aria-hidden="true"><Icon name="flag" size={20} /></span>
          <span className="stack task-rubric__text">
            <span className="muted small">연결된 평가 항목</span>
            <strong className="ellipsis">{rubric.map((r) => `${r.title}${r.points != null ? ` (${r.points}점)` : ''}`).join(', ')}</strong>
          </span>
        </Card>
      )}
      <Card className="task-steps" title="세부 단계" aside={<span className="num small strong task-steps__count">{done} / {t.steps.length} · {t.progressPercent}%</span>}>
        <Progress value={t.progressPercent} tone="primary" label="진행률" />
        <ul className="list" style={{ marginTop: 10 }}>
          {t.steps.map((step) => {
            const on = Boolean(step.completedAt);
            return (
              <li key={step.id}>
                <button type="button" className={`check-item${on ? ' check-item--on' : ''}`} aria-pressed={on} onClick={() => toggle(step)} disabled={check.isPending || !canEdit}>
                  <span className="check-box" aria-hidden="true">{on && <Icon name="check" size={14} />}</span>
                  <span className="grow">{step.text}</span>
                  {extras.aiStep(step.id) && <Chip tone="ai" icon="sparkle">AI 제안</Chip>}
                </button>
              </li>
            );
          })}
        </ul>
        {adding ? (
          <div className="row">
            <input className="field" autoFocus value={text} placeholder="단계를 적어 주세요" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addStep()} onBlur={addStep} />
          </div>
        ) : canEdit ? (
          <button type="button" className="link-btn" onClick={() => setAdding(true)}>+ 단계 추가</button>
        ) : null}
      </Card>
      {error && <Notice title="저장하지 못했어요">{error}</Notice>}
      {/* 팔로업 기록: 시안은 카드가 아니라 제목 + 세로 타임라인(에이전트=보라 점, 팀원=주황 점) */}
      {(events.data?.length ?? 0) > 0 && (
        <section className="task-log">
          <h2 className="task-section-title">팔로업 기록</h2>
          <ol className="log">
            {events.data!.map((e) => (
              <li key={e.id} className={e.actorMemberId ? 'log__member' : 'log__agent'}>
                <span className="muted small">{formatDayTime(e.occurredAt)} · {e.actorMemberId ? nameOf(members.data, e.actorMemberId) : '에이전트'}</span>
                <span className="small">{e.summary}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </Screen>
  );
}

// ── 6-4 ───────────────────────────────────────────────
const SIZES = [
  { value: '120', label: '소 · 2시간' },
  { value: '240', label: '중 · 4시간' },
  { value: '480', label: '대 · 8시간' },
];
export function TaskNew({ roomId }: { roomId: string }) {
  const add = useAddTask(roomId);
  const assignment = useAssignment(roomId);
  const members = useMembers(roomId);
  // 시안의 예시 값(제목·단계·마감 2026-12-12·평가 항목 'rb2')은 시연(mock) 모드에서만 미리 채워요.
  // 실서버(live)에서는 그대로 보내면 안 돼요: 'rb2'는 숫자 ID가 아니라 BE가 400으로 거절하고(TaskInput.rubricItemIds),
  // 마감 2026-12-12는 이미 지난 날짜라 만들자마자 지연 상태가 돼요. 그래서 live는 빈 값으로 시작해요.
  const [title, setTitle] = useState(USE_MOCK ? '발표 슬라이드 초안' : '');
  const [steps, setStepsState] = useState<string[]>(USE_MOCK ? ['문제 정의·시나리오 슬라이드', '데모 흐름 캡처', '기술 구성도', '팀원 검토 받기'] : ['']);
  const [assignee, setAssignee] = useState<string>('AGENT');
  const [due, setDue] = useState(USE_MOCK ? '2026-12-12' : '');
  const [size, setSize] = useState('240');
  const [rubricIds, setRubricIds] = useState<string[]>(USE_MOCK ? ['rb2'] : []);
  const [suggesting, setSuggesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rubric = (assignment.data?.confirmed ?? assignment.data?.draft)?.rubricItems ?? [];
  const resuggest = async () => {
    setSuggesting(true);
    try {
      setStepsState(await suggestSteps(roomId, title));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSuggesting(false);
    }
  };
  // 필수 입력: 제목, 마감일, 내용이 있는 세부 단계 1개 이상. 비어 있는 항목은 이름을 모아 안내해요.
  // (BE는 지난 마감도 받아 주므로 FE에서 과거 날짜를 막지 않아요. 날짜를 비우는 것만 막아요.)
  const missing = [!title.trim() && '제목', !due && '마감일', steps.filter((s) => s.trim()).length === 0 && '세부 단계'].filter(Boolean) as string[];
  const valid = missing.length === 0;
  const submit = async () => {
    if (!valid) return;
    setError(null);
    try {
      await add.mutateAsync({
        title: title.trim(),
        dueAt: fromDateInput(due),
        requiredSkills: [],
        estimatedMinutes: Number(size),
        stepTexts: steps.map((s) => s.trim()).filter(Boolean),
        rubricItemIds: rubricIds,
        proposeToMemberId: assignee === 'AGENT' ? undefined : assignee,
      });
      navigate(`/rooms/${roomId}/tasks`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  // 담당자 카드에 보이는 현재 선택 값의 이름
  // 담당자를 고르지 않으면 FE가 proposeToMemberId를 생략하고, BE(createManual)는 제안도 에이전트 실행도 하지 않아 미배정으로 남아요.
  // 그래서 live에서는 "에이전트가 제안해요"라고 하지 않고 사실대로 보여줘요. 시연(mock)은 시안 문구를 유지해요.
  const noAssignee = USE_MOCK ? '에이전트에게 맡기기' : '담당자 없이 만들기 (미배정)';
  const assigneeLabel = assignee === 'AGENT' ? noAssignee : nameOf(members.data, assignee) || noAssignee;
  // 평가 항목은 시안처럼 한 개를 고르는 드롭다운이에요(고르지 않으면 빈 배열).
  const rubricLabel = rubric.find((r) => r.id && rubricIds[0] === r.id);
  return (
    <Screen title="할 일 추가" back={`/rooms/${roomId}/tasks`} footer={
        // 제출은 MANUAL_TASK_SUBMIT_ENABLED(lib/features)로 막아 둬요. 꺼져 있으면 항상 눌러지고 "추후 고도화" 안내만 떠요.
        <Button onClick={MANUAL_TASK_SUBMIT_ENABLED ? submit : comingSoon} disabled={MANUAL_TASK_SUBMIT_ENABLED && (!valid || add.isPending)}>할 일 추가</Button>
      }>
      {/* 제목 카드: 작은 라벨 + 입력 */}
      <label className="card task-box">
        <span className="task-box__label">제목</span>
        <input className="task-box__input" value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      {/* 세부 단계 카드: 시안은 체크 칸 + 문장 + x, 헤더 오른쪽에 'AI로 다시 제안' */}
      <section className="card task-box task-newsteps">
        <div className="task-newsteps__head">
          <span className="task-box__label">세부 단계 · 진행률은 체크한 개수로 계산해요</span>
          <button type="button" className="task-ai-btn" onClick={resuggest} disabled={suggesting || !title.trim()}>{suggesting ? '제안 받는 중' : 'AI로 다시 제안'}</button>
        </div>
        <ol className="step-edit">
          {steps.map((s, i) => (
            <li key={i}>
              <span className="check-box" aria-hidden="true" />
              <input className="task-step-input" value={s} aria-label={`${i + 1}단계`} onChange={(e) => setStepsState(steps.map((x, j) => (j === i ? e.target.value : x)))} />
              <button type="button" className="icon-btn" aria-label={`${i + 1}단계 빼기`} onClick={() => setStepsState(steps.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
            </li>
          ))}
        </ol>
        <button type="button" className="link-btn task-add-step" onClick={() => setStepsState([...steps, ''])}>+ 단계 추가</button>
      </section>
      {/* 담당자: 카드 전체를 덮는 투명 select가 탭을 받아요(화면에는 선택값과 화살표만 보임) */}
      <label className="card task-pick">
        <span className="task-tile" aria-hidden="true"><Icon name="sparkle" size={20} /></span>
        <span className="task-pick__text">
          <span className="task-box__label">{USE_MOCK ? '담당자 · 비우면 에이전트가 이유와 함께 제안해요' : '담당자 · 담당자 없이 만들면 미배정으로 남아요'}</span>
          <strong className="ellipsis">{assigneeLabel}</strong>
        </span>
        <Chevron />
        <select className="task-pick__native" aria-label="담당자" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
          <option value="AGENT">{noAssignee}</option>
          {(members.data ?? []).map((m) => <option key={m.id} value={m.id}>{m.nickname}</option>)}
        </select>
      </label>
      <label className="card task-pick">
        <span className="task-tile task-tile--pink" aria-hidden="true"><Icon name="calendar" size={20} /></span>
        <span className="task-pick__text">
          <span className="task-box__label">마감일</span>
          <strong className="ellipsis">{due ? formatFullDate(due, true) : '날짜를 골라 주세요'}</strong>
        </span>
        <Chevron />
        <input type="date" className="task-pick__native" aria-label="마감일" value={due} onChange={(e) => setDue(e.target.value)} />
      </label>
      {rubric.length > 0 && (
        <label className="card task-pick">
          <span className="task-tile" aria-hidden="true"><Icon name="flag" size={20} /></span>
          <span className="task-pick__text">
            <span className="task-box__label">관련 평가 항목 (선택)</span>
            <strong className="ellipsis">{rubricLabel ? `${rubricLabel.title}${rubricLabel.points != null ? ` (${rubricLabel.points}점)` : ''}` : '선택 안 함'}</strong>
          </span>
          <Chevron />
          <select className="task-pick__native" aria-label="관련 평가 항목" value={rubricIds[0] ?? ''} onChange={(e) => setRubricIds(e.target.value ? [e.target.value] : [])}>
            <option value="">선택 안 함</option>
            {rubric.map((r) => r.id && <option key={r.id} value={r.id}>{r.title}{r.points != null ? ` (${r.points}점)` : ''}</option>)}
          </select>
        </label>
      )}
      <Field label="크기 (예상 시간)">
        <Segmented label="크기" options={SIZES} value={size} onChange={setSize} />
      </Field>
      {!valid && <p className="muted small" role="note">{missing.join(', ')}을(를) 입력해 주세요.</p>}
      {error && <Notice title="추가하지 못했어요">{error}</Notice>}
    </Screen>
  );
}
