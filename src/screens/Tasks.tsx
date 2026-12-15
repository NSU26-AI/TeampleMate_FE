// 6-1 할 일 배분안, 6-2 할 일 보드, 6-3 할 일 상세 (체크리스트), 6-4 할 일 직접 추가
import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { Avatar, Button, Card, Chip, ErrorBox, Field, Loading, Notice, Progress, Screen, Segmented, type Tone } from '../components/ui';
<<<<<<< HEAD
import { errorMessage } from '../api/client';
=======
import { USE_MOCK, errorMessage } from '../api/client';
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
import { daysUntil, formatDayTime, formatDayWithWeekday, formatFullDate, formatMinutes, fromDateInput, sizeLabel, today, toDateInput } from '../lib/date';
import { Link, navigate } from '../router';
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
        <Card title="이번 주 업무량" aside={<span className="muted small">배정 / 가용 시간</span>}>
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
<<<<<<< HEAD
      {!tasks.data && <Loading />}
=======
      {tasks.isError && <ErrorBox message={errorMessage(tasks.error)} onRetry={() => tasks.refetch()} />}
      {!tasks.data && !tasks.isError && <Loading />}
      {tasks.data && list.length === 0 && <p className="muted center">이번 회의에서 배분할 할 일이 아직 없어요.</p>}
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
      {list.map((t) => (
        <OfferCard key={t.id} roomId={roomId} task={t} members={members.data} />
      ))}
    </Screen>
  );
}
function OfferCard({ roomId, task, members }: { roomId: string; task: T.Task; members: T.Member[] | undefined }) {
  const offers = useOffers(roomId, task.id);
  const respond = useRespondOffer(roomId);
  const [error, setError] = useState<string | null>(null);
  const o = offers.data?.find((x) => x.status === 'PROPOSED' || x.status === 'ACCEPTED') ?? offers.data?.[0];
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
    <Card title={task.title} aside={<Chip tone="outline">{sizeLabel(task.estimatedMinutes)}</Chip>}>
      <div className="row small">
        <Avatar name={n} size={24} tone={avatarTone(o.memberId)} />
        <strong>{n}님에게 제안</strong>
        <span className="muted">· {formatDayWithWeekday(task.dueAt)}까지</span>
      </div>
      <p className="reason">{o.reason}</p>
      {o.status === 'ACCEPTED' ? (
        <Chip tone="ok" icon="check">수락함</Chip>
      ) : o.status === 'REJECTED' ? (
        <Chip tone="gray">거절함 · 에이전트가 다른 사람을 찾아요</Chip>
      ) : (
        <div className="btn-row">
          <Button variant="secondary" small onClick={() => answer('REJECT')} disabled={respond.isPending}>거절</Button>
          <Button small onClick={() => answer('ACCEPT')} disabled={respond.isPending}>수락</Button>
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
<<<<<<< HEAD
  const base = today() < '2026-11-25' ? '2026-11-25' : today();
=======
  // 시연용 데이터는 11/25 이후 날짜로 고정해서 보여주고, 실제 모드는 오늘부터 5일을 보여줘요.
  const base = USE_MOCK && today() < '2026-11-25' ? '2026-11-25' : today();
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
      right={<button type="button" className="icon-btn" aria-label="할 일 추가" onClick={() => navigate(`/rooms/${roomId}/tasks/new`)}><Icon name="plus" size={20} /></button>}
      nav={{ roomId, active: 'tasks' }}
    >
      <div className="days" role="tablist" aria-label="마감 날짜">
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
      <div className="chips chips--scroll" role="tablist" aria-label="상태">
        {(['ALL', 'TODO', 'IN_PROGRESS', 'DONE', 'LATE'] as Filter[]).map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} className={`pill${filter === f ? ' pill--on' : ''}`} onClick={() => setFilter(f)}>
            {f === 'ALL' ? '전체' : STATUS[f].label}
          </button>
        ))}
      </div>
      {tasks.isError && <ErrorBox message={errorMessage(tasks.error)} onRetry={() => tasks.refetch()} />}
      {!tasks.data && !tasks.isError && <Loading />}
      {tasks.data && list.length === 0 && <p className="muted center">이 조건의 할 일이 없어요.</p>}
      <ul className="list">
        {list.map((t) => {
          const s = statusOf(t);
          const n = nameOf(members.data, t.assigneeMemberId);
          const done = t.steps.filter((x) => x.completedAt).length;
<<<<<<< HEAD
          const late = -daysUntil(t.dueAt, s === 'LATE' && today() < t.dueAt.slice(0, 10) ? '2026-11-28' : today());
=======
          const late = -daysUntil(t.dueAt, USE_MOCK && s === 'LATE' && today() < t.dueAt.slice(0, 10) ? '2026-11-28' : today());
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
          const origin = extras.taskOrigin(t.id);
          return (
            <li key={t.id}>
              <Link to={`/rooms/${roomId}/tasks/${t.id}`} className={`card task-row task-row--${s.toLowerCase()}`}>
                <span className="task-row__origin muted small">{origin}{!t.assigneeMemberId ? ' · 담당자 없음' : ''}</span>
                <span className="row">
                  <Avatar name={n || '?'} size={30} tone={t.assigneeMemberId ? avatarTone(t.assigneeMemberId) : 'gray'} />
                  <span className="grow stack" style={{ gap: 2, minWidth: 0 }}>
                    <strong className="ellipsis">{t.title}</strong>
                    <span className="muted small">
                      {formatDayWithWeekday(t.dueAt)}{s === 'LATE' ? ` · ${Math.max(1, late)}일 지남` : ''} · 단계 {done}/{t.steps.length}
                    </span>
                  </span>
                  <Chip tone={STATUS[s].tone}>{STATUS[s].label}</Chip>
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
<<<<<<< HEAD
  const mine = t.assigneeMemberId === myMemberId(roomId);
  const toggle = async (step: T.TaskStep, version = t.version): Promise<T.Task | null> => {
    setError(null);
    try {
      return await check.mutateAsync({ stepId: step.id, completed: !step.completedAt, version });
    } catch (e) {
      setError(errorMessage(e));
      return null;
=======
  const mine = t.assigneeMemberId === myMemberId();
  const toggle = async (step: T.TaskStep) => {
    setError(null);
    try {
      await check.mutateAsync({ stepId: step.id, completed: !step.completedAt, version: t.version });
    } catch (e) {
      setError(errorMessage(e));
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
<<<<<<< HEAD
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
=======
  const finishAll = async () => {
    for (const step of t.steps.filter((x) => !x.completedAt)) await toggle(step);
  };
  const lateDays = s === 'LATE' ? Math.max(1, -daysUntil(t.dueAt, USE_MOCK && today() < t.dueAt.slice(0, 10) ? '2026-11-28' : today())) : 0;
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  return (
    <Screen
      title=""
      back={`/rooms/${roomId}/tasks`}
      footer={
        s !== 'DONE' && mine ? (
          <div className="btn-row">
            <Button variant="secondary" icon="refresh" onClick={() => navigate(`/rooms/${roomId}/agent`)}>재배분 요청</Button>
            <Button onClick={finishAll} disabled={check.isPending}>남은 단계 모두 완료</Button>
          </div>
        ) : undefined
      }
    >
      <div className="row">
        <Chip tone={STATUS[s].tone}>{s === 'LATE' ? `지연 ${lateDays}일` : STATUS[s].label}</Chip>
        {extras.taskOrigin(t.id) && <span className="muted small">{extras.taskOrigin(t.id)}에서 생성</span>}
      </div>
      <h1 className="page-title">{t.title}</h1>
      <Card className="facts">
        <div><span className="muted small">담당</span><strong className="small">{t.assigneeMemberId ? extras.fullName(t.assigneeMemberId, nameOf(members.data, t.assigneeMemberId)) : '없음'}</strong></div>
        <div><span className="muted small">마감</span><strong className="small">{formatDayWithWeekday(t.dueAt)}</strong></div>
        <div><span className="muted small">크기</span><strong className="small">{sizeLabel(t.estimatedMinutes)}</strong></div>
      </Card>
      <Card title="세부 단계" aside={<span className="num small strong">{done} / {t.steps.length} · {t.progressPercent}%</span>}>
        <Progress value={t.progressPercent} tone={s === 'LATE' ? 'danger' : 'primary'} label="진행률" />
        <ul className="list" style={{ marginTop: 10 }}>
          {t.steps.map((step) => {
            const on = Boolean(step.completedAt);
            return (
              <li key={step.id}>
                <button type="button" className={`check-item${on ? ' check-item--on' : ''}`} aria-pressed={on} onClick={() => toggle(step)} disabled={check.isPending}>
                  <span className="check-box" aria-hidden="true">{on && <Icon name="check" size={12} />}</span>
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
        ) : (
          <button type="button" className="link-btn" onClick={() => setAdding(true)}>+ 단계 추가</button>
        )}
      </Card>
      {error && <Notice title="저장하지 못했어요">{error}</Notice>}
      {(events.data?.length ?? 0) > 0 && (
        <Card title="팔로업 기록">
          <ol className="log">
            {events.data!.map((e) => (
              <li key={e.id}>
                <span className="muted small">{formatDayTime(e.occurredAt)} · {e.actorMemberId ? nameOf(members.data, e.actorMemberId) : '에이전트'}</span>
                <span className="small">{e.summary}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}
      {rubric.length > 0 && (
        <Card className="card--flat">
          <span className="muted small">연결된 평가 항목</span>
          <div className="chips">{rubric.map((r) => <Chip key={r.id} tone="outline">{r.title}{r.points != null ? ` (${r.points}점)` : ''}</Chip>)}</div>
        </Card>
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
<<<<<<< HEAD
  const [title, setTitle] = useState('발표 슬라이드 초안');
  const [steps, setStepsState] = useState<string[]>(['문제 정의·시나리오 슬라이드', '데모 흐름 캡처', '기술 구성도', '팀원 검토 받기']);
  const [assignee, setAssignee] = useState<string>('AGENT');
  const [due, setDue] = useState('2026-12-12');
  const [size, setSize] = useState('240');
  const [rubricIds, setRubricIds] = useState<string[]>(['rb2']);
=======
  const [title, setTitle] = useState(USE_MOCK ? '발표 슬라이드 초안' : '');
  const [steps, setStepsState] = useState<string[]>(USE_MOCK ? ['문제 정의·시나리오 슬라이드', '데모 흐름 캡처', '기술 구성도', '팀원 검토 받기'] : ['']);
  const [assignee, setAssignee] = useState<string>('AGENT');
  const [due, setDue] = useState(USE_MOCK ? '2026-12-12' : '');
  const [size, setSize] = useState('240');
  const [rubricIds, setRubricIds] = useState<string[]>(USE_MOCK ? ['rb2'] : []);
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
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
  const valid = title.trim() && due && steps.filter((s) => s.trim()).length > 0;
  const submit = async () => {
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
  return (
    <Screen title="할 일 추가" back={`/rooms/${roomId}/tasks`} footer={<Button onClick={submit} disabled={!valid || add.isPending}>할 일 추가</Button>}>
      <Field label="제목">
        <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="stack" style={{ gap: 8 }}>
        <div className="row row--between">
          <span className="form-field__label">세부 단계 <span className="form-field__hint">진행률은 체크한 개수로 계산해요</span></span>
        </div>
        <ol className="step-edit">
          {steps.map((s, i) => (
            <li key={i}>
              <span className="num muted small">{i + 1}</span>
              <input className="field field--sm" value={s} aria-label={`${i + 1}단계`} onChange={(e) => setStepsState(steps.map((x, j) => (j === i ? e.target.value : x)))} />
              <button type="button" className="icon-btn" aria-label={`${i + 1}단계 빼기`} onClick={() => setStepsState(steps.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
            </li>
          ))}
        </ol>
        <div className="row row--between">
          <button type="button" className="link-btn" onClick={() => setStepsState([...steps, ''])}>+ 단계 추가</button>
          <Button variant="ghost" small icon="sparkle" onClick={resuggest} disabled={suggesting || !title.trim()}>{suggesting ? '제안 받는 중' : 'AI로 다시 제안'}</Button>
        </div>
      </div>
      <Field label="담당자" hint="비우면 에이전트가 이유와 함께 제안해요">
        <div className="chips">
          <button type="button" className={`pill${assignee === 'AGENT' ? ' pill--on' : ''}`} onClick={() => setAssignee('AGENT')}>에이전트에게 맡기기</button>
          {(members.data ?? []).map((m) => (
            <button key={m.id} type="button" className={`pill${assignee === m.id ? ' pill--on' : ''}`} onClick={() => setAssignee(m.id)}>{m.nickname}</button>
          ))}
        </div>
      </Field>
      <Field label="마감일" hint={due ? formatFullDate(due, true) : undefined}>
        <input type="date" className="field" value={due} onChange={(e) => setDue(e.target.value)} />
      </Field>
      <Field label="크기 (예상 시간)" hint={formatMinutes(Number(size))}>
        <Segmented label="크기" options={SIZES} value={size} onChange={setSize} />
      </Field>
      {rubric.length > 0 && (
        <Field label="관련 평가 항목 (선택)">
          <div className="chips">
            {rubric.map((r) => {
              const on = Boolean(r.id && rubricIds.includes(r.id));
              return (
                <button key={r.id ?? r.title} type="button" className={`pill${on ? ' pill--on' : ''}`} aria-pressed={on} onClick={() => r.id && setRubricIds(on ? rubricIds.filter((x) => x !== r.id) : [...rubricIds, r.id])}>
                  {r.title}{r.points != null ? ` (${r.points}점)` : ''}
                </button>
              );
            })}
          </div>
        </Field>
      )}
      {error && <Notice title="추가하지 못했어요">{error}</Notice>}
    </Screen>
  );
}
