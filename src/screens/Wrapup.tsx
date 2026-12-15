// 7-1 제출 전 점검, 7-2 기여 기록 리포트
import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { AgentBubble, Avatar, Button, Card, Chip, ErrorBox, Field, Loading, Notice, Screen, Sheet, comingSoon, type Tone } from '../components/ui';
import { ApiError, USE_MOCK, errorMessage } from '../api/client';
import type * as T from '../api/types';
import { extras, myMemberId, useAssignment, useConfirmReport, useCreateReport, useRoom, useEvidenceEvents, useMembers, useReadiness, useReport, useSaveExplanation, useTaskTitle } from '../data/hooks';
import { dLabel, formatDayTime, formatDayWithWeekday, formatShortDay, toDateInput } from '../lib/date';
import { navigate } from '../router';
import { forgetReportId, rememberReportId } from '../lib/reportMemory';
import { avatarTone } from './Rooms';

const READY: Record<T.Readiness['items'][number]['status'], { label: string; tone: Tone }> = {
  READY: { label: '준비됨', tone: 'ok' },
  INSUFFICIENT: { label: '부족', tone: 'warn' },
  EMPTY: { label: '비어 있음', tone: 'danger' },
};

// ── 7-1 ───────────────────────────────────────────────
// 실제 서버에는 제출 전 점검(A079)이 아직 없어요. 그때는 기여 기록 리포트(A081)를 바로 만들 수 있게 해요.
// standalone 이면 방 홈의 "기여 기록 리포트" 띠에서 바로 온 것이라 "제출 전 점검" 제목·준비 중 안내 없이 리포트 만들기만 보여줘요.
export function ReportStart({ roomId, standalone = false }: { roomId: string; standalone?: boolean }) {
  const room = useRoom(roomId);
  const create = useCreateReport(roomId);
  const end = toDateInput(new Date().toISOString());
  const [course, setCourse] = useState('');
  const [from, setFrom] = useState(toDateInput(new Date(Date.now() - 30 * 86400000).toISOString()));
  const [to, setTo] = useState(end);
  const [error, setError] = useState<string | null>(null);
  const name = course || room.data?.name || '';
  const valid = name.trim().length > 0 && from <= to;
  const submit = async () => {
    setError(null);
    try {
      // 본문은 courseName·periodStart·periodEnd 세 필드뿐이에요(BE 는 다른 필드를 400 으로 거절).
      const rp = await create.mutateAsync({ courseName: name.trim(), periodStart: from, periodEnd: to });
      navigate(`/rooms/${roomId}/reports/${rp.id}`);
    } catch (e) {
      // BE: 방장이 아니면 403, 방 단계가 마무리(WRAP_UP·CLOSED)가 아니면 409 INVALID_STATE 예요.
      if (e instanceof ApiError && e.code === 'INVALID_STATE') setError('프로젝트가 마무리 단계가 되면 만들 수 있어요.');
      else if (e instanceof ApiError && e.status === 403) setError('방장만 만들 수 있어요.');
      else setError(errorMessage(e));
    }
  };
  const title = standalone ? '기여 기록 리포트' : '제출 전 점검';
  return (
    <Screen title={title} back={`/rooms/${roomId}`} footer={<Button onClick={submit} disabled={!valid || create.isPending}>기여 기록 리포트 만들기</Button>}>
      {!standalone && <Notice title="제출 전 점검은 아직 준비 중이에요">서버에 점검 기능이 아직 없어요. 기여 기록 리포트는 지금 만들 수 있어요.</Notice>}
      <Field label="과목명">
        <input className="field" value={name} onChange={(e) => setCourse(e.target.value)} />
      </Field>
      <Field label="기록 시작일">
        <input type="date" className="field" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
      </Field>
      <Field label="기록 종료일">
        <input type="date" className="field" value={to} min={from} max={end} onChange={(e) => setTo(e.target.value)} />
      </Field>
      {error && <Notice title="리포트를 만들지 못했어요">{error}</Notice>}
    </Screen>
  );
}

/**
 * 7-2 라우트 껍데기. 리포트를 불러오는 데 성공하면 그 id 를 이 기기에 기억해요.
 * 방장이 공유한 주소로 처음 연 팀원도 다음부터는 방 홈의 "기여 기록 리포트" 띠로 바로 열 수 있어요(목록 API 가 없는 BE 의 빈칸을 메우는 최소 장치).
 * 7-2 화면(ReportScreen) 자체는 건드리지 않아요.
 */
export function ReportRoute({ roomId, reportId }: { roomId: string; reportId: string }) {
  const report = useReport(roomId, reportId);
  const loaded = !!report.data;
  // BE 는 새 버전을 만들면 이전 버전을 SUPERSEDED 로 바꾸지만 조회는 그대로 200 이에요(ReportConfirmService.get).
  // 대체된 옛 버전은 기억하지 않고(기억해 둔 새 id 를 덮어쓰면 안 돼요), 기억해 둔 id 가 옛 버전이면 지워요.
  const superseded = report.data?.status === 'SUPERSEDED';
  useEffect(() => {
    if (!loaded || USE_MOCK) return;
    if (superseded) forgetReportId(roomId, reportId);
    else rememberReportId(roomId, reportId);
  }, [loaded, superseded, roomId, reportId]);
  return <ReportScreen roomId={roomId} reportId={reportId} />;
}

export function Readiness({ roomId }: { roomId: string }) {
  const r = useReadiness(roomId);
  const a = useAssignment(roomId);
  if (r.isError && r.error instanceof ApiError && r.error.code === 'NOT_IN_BACKEND') return <ReportStart roomId={roomId} />;
  if (r.isError) return <Screen title="제출 전 점검" back={`/rooms/${roomId}`}><ErrorBox message={errorMessage(r.error)} onRetry={() => r.refetch()} /></Screen>;
  if (!r.data) return <Screen title="제출 전 점검" back={`/rooms/${roomId}`}><Loading /></Screen>;
  const items = r.data.items;
  const count = (s: string) => items.filter((i) => i.status === s).length;
  const deadline = (a.data?.confirmed ?? a.data?.draft)?.deadlineAt;
  const lacking = items.some((i) => i.status !== 'READY');
  const desc = (i: T.Readiness['items'][number]) => {
    if (i.status === 'EMPTY') return '이 항목에 연결된 할 일이 없어요. 할 일을 추가해 주세요.';
    if (i.status === 'READY') return `연결된 할 일 ${i.totalTaskCount}개를 모두 마쳤어요.`;
    const left = i.remainingTaskIds.map((id) => extras.readinessRemaining(id)).filter(Boolean);
    return `할 일 ${i.totalTaskCount}개 중 ${i.completedTaskCount}개를 마쳤어요.${left.length ? ` ${left.join(', ')}이 남았어요.` : ''}`;
  };
  // 부족한 항목을 먼저 보여줘요 (비어 있음 → 부족 → 준비됨)
  const order = ['EMPTY', 'INSUFFICIENT', 'READY'];
  const sorted = items.slice().sort((x, y) => order.indexOf(x.status) - order.indexOf(y.status));
  return (
    <Screen title="제출 전 점검" back={`/rooms/${roomId}`} footer={lacking ? <Button icon="calendar" onClick={() => navigate(`/rooms/${roomId}/meetings/new`)}>점검 회의 시간 찾기</Button> : undefined}>
      {deadline && <p className="muted small" style={{ marginTop: -8 }}>최종 제출 {formatDayWithWeekday(deadline)} · {dLabel(deadline, r.data.checkedAt)}</p>}
      <Card className="card--hero">
        <strong className="hero__text">{r.data.summary}</strong>
        <div className="stats stats--hero">
          <div><strong className="num">{count('READY')}</strong><span>준비됨</span></div>
          <div><strong className="num">{count('INSUFFICIENT')}</strong><span>부족</span></div>
          <div><strong className="num">{count('EMPTY')}</strong><span>비어 있음</span></div>
        </div>
      </Card>
      <p className="muted small">연결된 할 일이 끝났는지만 봐요. 제출물의 내용이 좋은지는 판단하지 않아요.</p>
      <ul className="list">
        {sorted.map((i) => (
          <li key={i.rubricItemId}>
            <Card className={`ready-item ready-item--${i.status.toLowerCase()}`}>
              <div className="row row--between">
                <strong>{i.title}{i.points != null ? ` · ${i.points}점` : ''}</strong>
                <Chip tone={READY[i.status].tone}>{READY[i.status].label}</Chip>
              </div>
              <p className="small muted" style={{ margin: 0 }}>{desc(i)}</p>
              {i.status !== 'READY' && (
                <Button variant="secondary" small icon="plus" onClick={() => navigate(`/rooms/${roomId}/tasks/new`)}>할 일 추가</Button>
              )}
            </Card>
          </li>
        ))}
      </ul>
      {lacking && <AgentBubble>부족한 항목이 있어요. 마지막으로 짧게 점검 회의를 잡아 볼까요?</AgentBubble>}
    </Screen>
  );
}

// ── 7-2 ───────────────────────────────────────────────
export function ReportScreen({ roomId, reportId }: { roomId: string; reportId: string }) {
  const report = useReport(roomId, reportId);
  const members = useMembers(roomId);
  const save = useSaveExplanation(roomId, reportId);
  const confirm = useConfirmReport(roomId, reportId);
  const [text, setText] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<{ title: string; groups: [string, string[]][] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (report.isError) return <Screen title="기여 기록 리포트" back={`/rooms/${roomId}`}><ErrorBox message={errorMessage(report.error)} onRetry={() => report.refetch()} /></Screen>;
  if (!report.data) return <Screen title="기여 기록 리포트" back={`/rooms/${roomId}`}><Loading /></Screen>;
  const rp = report.data;
  // 방장이 리포트를 다시 만들면 이 버전은 대체돼서, 설명 저장·확인(A083·A084)이 409 INVALID_STATE 로 거절돼요.
  const superseded = rp.status === 'SUPERSEDED';
  const me = rp.members.find((m) => m.memberId === myMemberId(roomId)) ?? rp.members[0];
  const explanation = text ?? me.explanation ?? '';
  // PRD F-16: 팀원 전원이 확인해야 제출용 PDF를 만들 수 있어요.
  const allConfirmed = rp.members.every((m) => m.confirmed);
  const late = extras.lateArrivals(me.memberId);
  const handedTo = USE_MOCK && me.handedOverTaskIds.length ? ' · 재배분 투표로 지훈님에게' : '';
  const submit = async () => {
    setError(null);
    try {
      if ((me.explanation ?? '') !== explanation.trim()) await save.mutateAsync({ contentHash: rp.contentHash, explanation: explanation.trim() });
      await confirm.mutateAsync(rp.contentHash);
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <Screen
      title="기여 기록 리포트"
      back={`/rooms/${roomId}`}
      footer={
        <div className="stack" style={{ gap: 6 }}>
          <Button onClick={submit} disabled={me.confirmed || superseded || confirm.isPending || save.isPending}>{me.confirmed ? '내 항목을 확인했어요' : '내 항목 확인하기'}</Button>
          {/* PDF 생성(A085)은 백엔드에 없어서, 전원 확인 뒤에도 누르면 안내만 보여줘요. */}
          <Button variant="ghost" icon="file" onClick={comingSoon} disabled={!allConfirmed}>PDF 인쇄 · 전원 확인 후 생성</Button>
        </div>
      }
    >
      {superseded && <Notice tone="warn" icon="info" title="새 버전이 만들어졌어요">이 리포트는 새 버전으로 바뀌었어요. 방장에게 새 리포트 주소를 받아 열어 주세요.</Notice>}
      <Card className="facts">
        <div><span className="muted small">프로젝트</span><strong className="small">{rp.courseName}</strong></div>
        <div><span className="muted small">기간</span><strong className="small">{formatShortDay(rp.periodStart)} – {formatShortDay(rp.periodEnd)}</strong></div>
        <div><span className="muted small">팀원</span><strong className="small">{rp.members.length}명</strong></div>
      </Card>
      <Card>
        <div className="row">
          <Avatar name={me.nickname} size={36} tone={avatarTone(me.memberId)} />
          <strong className="grow">{extras.fullName(me.memberId, me.nickname)}</strong>
          <Chip tone="primary">내 기록</Chip>
        </div>
        <dl className="record">
          <EvidenceRow label="맡은 일" onOpen={() => setEvidence({ title: '맡은 일', groups: [['처음 배정', me.initialTaskIds], ['넘겨받은 일', me.receivedTaskIds]] })}>
            처음 배정 {me.initialTaskIds.length}개 · 넘겨받은 일 {me.receivedTaskIds.length}개
          </EvidenceRow>
          <EvidenceRow label="끝낸 일" onOpen={() => setEvidence({ title: '끝낸 일', groups: [['기한 안에', me.completedOnTimeTaskIds], ['지연', me.completedLateTaskIds]] })}>
            기한 안에 {me.completedOnTimeTaskIds.length}개 · 지연 {me.completedLateTaskIds.length}개
          </EvidenceRow>
          <EvidenceRow label="넘긴 일" onOpen={() => setEvidence({ title: '넘긴 일', groups: [['넘긴 일', me.handedOverTaskIds]] })}>
            {me.handedOverTaskIds.length}개{handedTo}
          </EvidenceRow>
          <div><dt>회의 참석</dt><dd>{me.totalMeetings}회 중 {me.attendedMeetings}회{late !== undefined ? ` · 늦은 도착 ${late}회` : ''}</dd></div>
        </dl>
        <Field label="내 설명 한 줄 (선택)">
          <textarea className="field" rows={2} maxLength={100} value={explanation} disabled={me.confirmed || superseded} onChange={(e) => setText(e.target.value)} placeholder="기록만으로 전하기 어려운 사정을 적어요" />
        </Field>
      </Card>
      <Card title="확인 현황">
        <div className="chips">
          {rp.members.map((m) => (
            <Chip key={m.memberId} tone={m.confirmed ? 'ok' : 'gray'} icon={m.confirmed ? 'check' : 'clock'}>
              {(members.data?.find((x) => x.id === m.memberId)?.nickname ?? m.nickname)} {m.confirmed ? '확인함' : '대기'}
            </Chip>
          ))}
        </div>
      </Card>
      <Notice tone="info" icon="info">점수·순위·발언량은 담기지 않아요. 맡은 일, 끝낸 일, 참석 기록만 담겨요.</Notice>
      {error && <Notice title="확인하지 못했어요">{error}</Notice>}
      <Sheet open={evidence !== null} onClose={() => setEvidence(null)} title={`근거 기록 · ${evidence?.title ?? ''}`}>
        {evidence && (
          <div className="stack">
            {evidence.groups.map(([label, ids]) => (
              <section key={label} className="stack" style={{ gap: 8 }}>
                <strong className="small">{label} <span className="num muted">{ids.length}</span></strong>
                {ids.length === 0 ? <p className="muted small" style={{ margin: 0 }}>없어요</p> : ids.map((id) => <EvidenceTask key={id} roomId={roomId} taskId={id} members={members.data} />)}
              </section>
            ))}
            <p className="muted small" style={{ margin: 0 }}>체크리스트 완료 시각, 재배분 결과 같은 기록만 보여줘요. 점수나 평가는 없어요.</p>
          </div>
        )}
      </Sheet>
    </Screen>
  );
}

/** 7-2: 각 항목에서 근거 기록을 열어 볼 수 있다 (PRD F-16). */
function EvidenceRow({ label, onOpen, children }: { label: string; onOpen: () => void; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <button type="button" className="evidence-link" onClick={onOpen} aria-label={`${label} 근거 기록 보기`}>
          <span>{children}</span>
          <span className="evidence-link__cta">근거<Icon name="chevron-right" size={14} /></span>
        </button>
      </dd>
    </div>
  );
}

/** 할 일 하나의 변경 근거(A065) */
function EvidenceTask({ roomId, taskId, members }: { roomId: string; taskId: string; members: T.Member[] | undefined }) {
  const title = useTaskTitle(roomId, taskId);
  const events = useEvidenceEvents(roomId, taskId, true);
  const who = (id: string | null) => (id ? members?.find((m) => m.id === id)?.nickname ?? '' : '에이전트');
  return (
    <div className="card card--flat evidence-task">
      <strong className="small">{title || '할 일'}</strong>
      {events.isError ? (
        <ErrorBox message={errorMessage(events.error)} onRetry={() => events.refetch()} />
      ) : !events.data ? (
        <Loading />
      ) : events.data.length === 0 ? (
        <p className="muted small" style={{ margin: 0 }}>남은 기록이 없어요</p>
      ) : (
        <ul className="list evidence-task__events">
          {events.data.map((e) => (
            <li key={e.id} className="small">
              <span className="muted num">{formatDayTime(e.occurredAt)}</span> · {e.summary}{e.actorMemberId ? ` (${who(e.actorMemberId)})` : ''}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
