import { useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { Button, Card, Chip, ErrorBox, Loading, Notice, Screen } from '../components/ui';
import { errorMessage } from '../api/client';
import type * as T from '../api/types';
import { extras, useAssignment, useConfirmAssignmentAndPlan, usePlan } from '../data/hooks';
import { formatDayWithWeekday, formatShortDay, toDateInput, fromDateInput } from '../lib/date';
import { navigate } from '../router';
import { OnbMark } from './Onboarding';

/**
 * 3-7 계획 확인·수정
 *
 * 수정 내용
 * - 위 안내 문구: "중간 마감 날짜가 흐렸어요"는 무엇이 흐린지 알기 어려웠어요.
 *   AI가 안내문에서 날짜를 확실히 읽지 못했다는 뜻이라, 그렇게 풀어 쓰고
 *   읽은 날짜를 함께 보여 주며 무엇을 하면 되는지(맞는지 확인·수정) 말하도록 바꿨어요.
 *   해당 줄(중간 마감)에도 '확인 필요' 표시를 붙여 어디를 보면 되는지 이어지게 했어요.
 * - 겹침: 이전 시안은 과제 정보 카드 안 줄을 고정 좌표로 놓아 '제출물' 줄이
 *   '중간 마감' 줄과 겹쳤어요. 줄마다 높이를 갖는 목록(InfoRow)으로 바꿔
 *   글자 크기·칩 개수가 바뀌어도 줄이 아래로 밀리기만 하고 겹치지 않아요.
 * - 계획 초안의 '할 일 N개' 칩은 한 줄로 고정해 박스를 넘지 않게 했어요.
 *
 * API v0.3의 Assignment에는 "확실히 못 읽음" 표시가 없어요. 실제 서버에서는
 * 중간 마감이 비어 있으면 "직접 입력해 주세요" 안내를 띄워요 (API 명세: 날짜를 못 읽으면 직접 입력 안내).
 */
export function PlanConfirm({ roomId }: { roomId: string }) {
  const a = useAssignment(roomId);
  const p = usePlan(roomId);
  if (a.isError || p.isError) return <Screen title="계획 확인·수정" back={`/rooms/${roomId}`}><ErrorBox message={errorMessage(a.error ?? p.error)} onRetry={() => (a.refetch(), p.refetch())} /></Screen>;
  if (!a.data || !p.data) return <Screen title="계획 확인·수정" back={`/rooms/${roomId}`}><Loading /></Screen>;
  return <PlanForm roomId={roomId} assignment={a.data} plan={p.data} />;
}

type Draft = {
  title: string;
  goal: string;
  deadlineAt: string;
  mid: T.FixedDeadline | null;
  deliverables: T.DeliverableInput[];
  rubric: T.RubricInput[];
};

function PlanForm({ roomId, assignment, plan }: { roomId: string; assignment: T.Assignment; plan: T.Plan }) {
  const src = assignment.confirmed ?? assignment.draft;
  const [draft, setDraft] = useState<Draft>({
    title: src.title ?? '',
    goal: src.goal ?? '',
    deadlineAt: src.deadlineAt ?? '',
    mid: src.intermediateDeadlines[0] ?? null,
    deliverables: src.deliverables,
    rubric: src.rubricItems,
  });
  const [midChecked, setMidChecked] = useState(!extras.assignmentUncertain().includes('intermediateDeadlines.0') && Boolean(src.intermediateDeadlines[0]));
  const [editing, setEditing] = useState<null | 'title' | 'goal' | 'deadline' | 'mid' | 'deliverables' | 'rubric'>(null);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirmAssignmentAndPlan(roomId);

  const midNeedsCheck = !midChecked;
  const bufferDays = bufferBetween(plan, draft.deadlineAt);

  const setMidDate = (value: string) => {
    if (!value) return;
    setDraft((d) => ({ ...d, mid: { title: d.mid?.title ?? '중간 마감', dueAt: fromDateInput(value) } }));
    setMidChecked(true);
    setEditing(null);
  };

  const submit = async () => {
    setError(null);
    try {
      await confirm.mutateAsync({
        assignment: {
          version: assignment.version,
          title: draft.title,
          goal: draft.goal,
          deadlineAt: draft.deadlineAt,
          intermediateDeadlines: draft.mid ? [draft.mid] : [],
          deliverables: draft.deliverables,
          rubricItems: draft.rubric,
        },
        plan: { version: plan.version, milestones: plan.milestones.map(({ id, title, startsOn, dueOn }) => ({ id, title, startsOn, dueOn })) },
      });
      navigate(`/rooms/${roomId}`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Screen
      title="이렇게 읽었어요"
      back={`/rooms/${roomId}/assignment/upload`}
      footer={
        <Button onClick={submit} disabled={midNeedsCheck || confirm.isPending || !draft.title || !draft.deadlineAt}>
          이대로 계획 확정하기
        </Button>
      }
    >
      <OnbMark id="3-7" />
      {midNeedsCheck && (
        <Notice title="중간 마감 날짜를 확실히 읽지 못했어요">
          {draft.mid
            ? `안내문에서 ${formatDayWithWeekday(draft.mid.dueAt)}로 읽었어요. 맞는지 확인해 주세요.`
            : '안내문에서 날짜를 찾지 못했어요. 직접 입력해 주세요.'}
        </Notice>
      )}
      {error && <Notice title="확정하지 못했어요">{error}</Notice>}

      <Card className="info-card">
        <InfoRow
          label="과제명"
          value={editing === 'title' ? <TextEdit value={draft.title} onDone={(v) => (setDraft((d) => ({ ...d, title: v })), setEditing(null))} /> : draft.title}
          onEdit={editing === 'title' ? undefined : () => setEditing('title')}
        />
        <InfoRow
          label="목표"
          value={
            editing === 'goal' ? (
              <TextEdit value={draft.goal} onDone={(v) => (setDraft((d) => ({ ...d, goal: v })), setEditing(null))} />
            ) : draft.goal ? (
              draft.goal
            ) : (
              <span className="muted">안내문에서 찾지 못했어요</span>
            )
          }
          onEdit={editing === 'goal' ? undefined : () => setEditing('goal')}
        />
        <InfoRow
          label="최종 제출일"
          value={
            editing === 'deadline' ? (
              <input type="date" className="field info-row__input" defaultValue={toDateInput(draft.deadlineAt)} autoFocus onBlur={(e) => (e.target.value && setDraft((d) => ({ ...d, deadlineAt: fromDateInput(e.target.value) })), setEditing(null))} aria-label="최종 제출일" />
            ) : draft.deadlineAt ? formatDayWithWeekday(draft.deadlineAt) : '입력 필요'
          }
          onEdit={editing === 'deadline' ? undefined : () => setEditing('deadline')}
        />
        <InfoRow
          label="중간 마감"
          highlight={midNeedsCheck}
          value={
            editing === 'mid' ? (
              <input
                type="date"
                className="field info-row__input"
                defaultValue={draft.mid ? toDateInput(draft.mid.dueAt) : ''}
                autoFocus
                aria-label="중간 마감 날짜"
                onBlur={(e) => (e.target.value ? setMidDate(e.target.value) : setEditing(null))}
                onKeyDown={(e) => e.key === 'Enter' && setMidDate(e.currentTarget.value)}
              />
            ) : (
              <span className="info-row__value-wrap">
                <span>{draft.mid ? `${formatDayWithWeekday(draft.mid.dueAt)} · ${draft.mid.title}` : '입력 필요'}</span>
                {midNeedsCheck && <Chip tone="warn">확인 필요</Chip>}
              </span>
            )
          }
          onEdit={editing === 'mid' ? undefined : () => setEditing('mid')}
          extra={
            midNeedsCheck && draft.mid && editing !== 'mid' ? (
              <button type="button" className="link-btn info-row__confirm" onClick={() => setMidChecked(true)}>
                이 날짜가 맞아요
              </button>
            ) : null
          }
        />
        <InfoRow
          label="제출물"
          value={
            editing === 'deliverables' ? (
              <TextEdit
                value={draft.deliverables.map((d) => d.title).join(', ')}
                hint="쉼표로 나눠 적어요"
                onDone={(v) => (
                  setDraft((d) => ({ ...d, deliverables: v.split(',').map((t) => t.trim()).filter(Boolean).map((title) => d.deliverables.find((x) => x.title === title) ?? { title }) })),
                  setEditing(null)
                )}
              />
            ) : (
              <span className="chips">
                {draft.deliverables.map((d) => (
                  <Chip key={d.id ?? d.title} tone="outline">
                    {d.title}
                  </Chip>
                ))}
              </span>
            )
          }
          onEdit={editing === 'deliverables' ? undefined : () => setEditing('deliverables')}
        />
      </Card>

      <Card title="평가 항목" aside={<span className="muted small">배점</span>}>
        <ul className="score-list">
          {draft.rubric.map((c, i) => (
            <li key={c.id ?? i}>
              {editing === 'rubric' ? (
                <>
                  <input className="field field--sm" value={c.title} aria-label="평가 항목 이름" onChange={(e) => setDraft((d) => ({ ...d, rubric: d.rubric.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) }))} />
                  <input className="field field--sm field--pt" inputMode="numeric" value={c.points ?? ''} aria-label="배점" onChange={(e) => setDraft((d) => ({ ...d, rubric: d.rubric.map((x, j) => (j === i ? { ...x, points: e.target.value ? Number(e.target.value.replace(/\D/g, '')) : null } : x)) }))} />
                </>
              ) : (
                <>
                  <span>{c.title}</span>
                  <span className="score-list__pt">{c.points != null ? `${c.points}점` : '배점 없음'}</span>
                </>
              )}
            </li>
          ))}
        </ul>
        <div className="row row--between" style={{ marginTop: 10 }}>
          <button type="button" className="link-btn" onClick={() => (setDraft((d) => ({ ...d, rubric: [...d.rubric, { title: '새 평가 항목', points: null }] })), setEditing('rubric'))}>
            + 평가 항목 추가
          </button>
          <button type="button" className="link-btn" onClick={() => setEditing(editing === 'rubric' ? null : 'rubric')}>
            {editing === 'rubric' ? '다 고쳤어요' : '고치기'}
          </button>
        </div>
      </Card>

      <Card title="계획 초안" aside={<Chip>마감 역산 · 여유 {bufferDays}일</Chip>}>
        <ol className="timeline">
          {plan.milestones
            .slice()
            .sort((x, y) => x.position - y.position)
            .map((m) => (
              <li key={m.id} className="timeline__item">
                <span className={`timeline__dot${m.fixedDeadline ? ' timeline__dot--fixed' : ''}`} aria-hidden="true" />
                <span className="timeline__name">{m.title}</span>
                <span className="timeline__date">{formatShortDay(m.dueOn)}</span>
                <Chip tone="outline">할 일 {plan.tasks.filter((t) => t.dueAt.slice(0, 10) === m.dueOn).length}개</Chip>
              </li>
            ))}
        </ol>
      </Card>
    </Screen>
  );
}

/** 마지막 마일스톤 전 단계와 최종 마감 사이 여유 일수 (계획 초안의 "여유 N일") */
function bufferBetween(plan: T.Plan, deadlineAt: string) {
  const ms = plan.milestones.slice().sort((a, b) => a.position - b.position);
  const beforeLast = ms[ms.length - 2];
  if (!beforeLast || !deadlineAt) return 0;
  const diff = (Date.parse(deadlineAt.slice(0, 10)) - Date.parse(beforeLast.dueOn)) / 86400000;
  return Math.max(0, Math.round(diff) - 1);
}

function TextEdit({ value, onDone, hint }: { value: string; onDone: (v: string) => void; hint?: string }) {
  return (
    <input
      className="field info-row__input"
      defaultValue={value}
      autoFocus
      placeholder={hint}
      aria-label={hint ?? '고치기'}
      onBlur={(e) => onDone(e.target.value.trim() || value)}
      onKeyDown={(e) => e.key === 'Enter' && onDone(e.currentTarget.value.trim() || value)}
    />
  );
}

function InfoRow({ label, value, onEdit, highlight, extra }: { label: string; value: ReactNode; onEdit?: () => void; highlight?: boolean; extra?: ReactNode }) {
  return (
    <div className={`info-row${highlight ? ' info-row--highlight' : ''}`}>
      <span className="info-row__label">{label}</span>
      <span className="info-row__value">
        {value}
        {extra}
      </span>
      {onEdit ? (
        <button type="button" className="icon-btn" aria-label={`${label} 고치기`} onClick={onEdit}>
          <Icon name="edit" size={14} />
        </button>
      ) : (
        <span />
      )}
    </div>
  );
}
